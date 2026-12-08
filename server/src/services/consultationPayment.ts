import mongoose from 'mongoose';
import Appointment from '../models/Appointment';
import Lead from '../models/Lead';
import PaymentRecord from '../models/PaymentRecord';
import { creditConsultationWalletOnce } from './wallet';
import {
  CONSULTATION_PLATFORM_FEE_PERCENT,
  LEGACY_CONSULTATION_PAYOUT_FEE_PERCENT,
} from '../constants/consultationFees';

interface ConsultationPaymentInput {
  reference: string;
  amount: number;
  currency: string;
  appointmentId: string;
  userId?: string;
}

export class ConsultationPaymentError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
    this.name = 'ConsultationPaymentError';
  }
}

export async function processConsultationPayment({
  reference,
  amount,
  currency,
  appointmentId,
  userId,
}: ConsultationPaymentInput) {
  if (!mongoose.isValidObjectId(appointmentId)) {
    throw new ConsultationPaymentError('Invalid appointment reference', 400);
  }

  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    throw new ConsultationPaymentError('Appointment not found', 404);
  }

  if (currency !== 'NGN' || amount !== Math.round(appointment.totalAmount * 100)) {
    throw new ConsultationPaymentError('Payment amount or currency does not match the appointment', 400);
  }

  if (userId && userId !== appointment.clientId.toString()) {
    throw new ConsultationPaymentError('Payment does not belong to this appointment client', 403);
  }

  const existingRecord = await PaymentRecord.findOne({ paystackRef: reference });
  if (
    existingRecord &&
    (existingRecord.type !== 'consultation' ||
      existingRecord.appointmentId?.toString() !== appointment._id.toString())
  ) {
    throw new ConsultationPaymentError('Payment reference is already associated with another transaction', 409);
  }

  if (appointment.paymentStatus === 'paid' && appointment.paymentRef !== reference) {
    throw new ConsultationPaymentError('Appointment has already been paid with a different reference', 409);
  }

  const clientSurcharge = appointment.clientSurcharge ?? 0;
  const lawyerPayoutFee = appointment.lawyerPayoutFee ??
    Math.round(appointment.consultationFee * LEGACY_CONSULTATION_PAYOUT_FEE_PERCENT / 100);
  const payoutFeePercent = appointment.lawyerPayoutFee === undefined
    ? LEGACY_CONSULTATION_PAYOUT_FEE_PERCENT
    : CONSULTATION_PLATFORM_FEE_PERCENT;

  const claimedAppointment = await Appointment.findOneAndUpdate(
    {
      _id: appointment._id,
      $or: [
        { paymentStatus: { $ne: 'paid' } },
        { paymentRef: reference },
      ],
    },
    {
      $set: {
        paymentStatus: 'paid',
        paymentRef: reference,
        status: 'confirmed',
      },
    },
    { new: true }
  );

  if (!claimedAppointment) {
    throw new ConsultationPaymentError('Appointment has already been paid with a different reference', 409);
  }

  let isNewPayment = false;
  if (!existingRecord) {
    try {
      await PaymentRecord.create({
        userId: appointment.clientId,
        appointmentId: appointment._id,
        lawyerId: appointment.lawyerId,
        clientId: appointment.clientId,
        amount: appointment.totalAmount,
        platformFee: clientSurcharge + lawyerPayoutFee,
        lawyerAmount: appointment.consultationFee - lawyerPayoutFee,
        paystackRef: reference,
        status: 'completed',
        type: 'consultation',
        metadata: {
          clientSurcharge,
          clientSurchargePercent: appointment.clientSurcharge === undefined ? 0 : CONSULTATION_PLATFORM_FEE_PERCENT,
          lawyerPayoutFee,
          lawyerPayoutFeePercent: payoutFeePercent,
        },
      });
      isNewPayment = true;
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;

      const duplicateRecord = await PaymentRecord.findOne({ paystackRef: reference });
      if (
        !duplicateRecord ||
        duplicateRecord.type !== 'consultation' ||
        duplicateRecord.appointmentId?.toString() !== appointment._id.toString()
      ) {
        throw new ConsultationPaymentError('Payment reference is already associated with another transaction', 409);
      }
    }
  }

  await creditConsultationWalletOnce({
    lawyerId: claimedAppointment.lawyerId,
    appointmentId: claimedAppointment._id,
    paymentRef: reference,
    amount: claimedAppointment.consultationFee,
    platformFee: lawyerPayoutFee,
    description: `Consultation payment - ${claimedAppointment.consultationType}`,
  });

  if (claimedAppointment.leadId) {
    await Lead.findByIdAndUpdate(claimedAppointment.leadId, {
      status: 'booked',
      paymentStatus: 'paid',
      paymentRef: reference,
    });
  }

  return { appointment: claimedAppointment, isNewPayment };
}
