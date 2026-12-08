import mongoose from 'mongoose';
import Wallet from '../models/Wallet';

export async function getOrCreateWallet(lawyerId: mongoose.Types.ObjectId) {
  try {
    const wallet = await Wallet.findOneAndUpdate(
      { lawyerId },
      {
        $setOnInsert: {
          lawyerId,
          balance: 0,
          totalEarned: 0,
          pendingBalance: 0,
          platformFeesOwed: 0,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    if (!wallet) {
      throw new Error(`Wallet could not be created for lawyer ${lawyerId.toString()}`);
    }
    return wallet;
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;

    const wallet = await Wallet.findOne({ lawyerId });
    if (!wallet) throw error;
    return wallet;
  }
}

interface ConsultationWalletCredit {
  lawyerId: mongoose.Types.ObjectId;
  appointmentId: mongoose.Types.ObjectId;
  paymentRef: string;
  amount: number;
  platformFee: number;
  description: string;
}

export async function creditConsultationWalletOnce({
  lawyerId,
  appointmentId,
  paymentRef,
  amount,
  platformFee,
  description,
}: ConsultationWalletCredit): Promise<boolean> {
  try {
    await Wallet.updateOne(
      { lawyerId },
      {
        $setOnInsert: {
          lawyerId,
          balance: 0,
          totalEarned: 0,
          pendingBalance: 0,
          platformFeesOwed: 0,
        },
      },
      { upsert: true }
    );
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
  }

  const wallet = await Wallet.findOneAndUpdate(
    {
      lawyerId,
      transactions: {
        $not: {
          $elemMatch: { appointmentId, type: 'credit' },
        },
      },
    },
    {
      $inc: {
        balance: amount,
        totalEarned: amount,
        platformFeesOwed: platformFee,
      },
      $push: {
        transactions: {
          $each: [
            { type: 'credit', amount, description, appointmentId, paymentRef },
            {
              type: 'platform_fee',
              amount: platformFee,
              description: `Platform fee for ${description}`,
              appointmentId,
              paymentRef,
            },
          ],
        },
      },
    },
    { new: true }
  );

  if (wallet) return true;

  const credited = await Wallet.exists({
    lawyerId,
    transactions: {
      $elemMatch: { appointmentId, type: 'credit' },
    },
  });
  if (credited) return false;

  throw new Error(`Wallet credit could not be applied for appointment ${appointmentId.toString()}`);
}

interface FractionalWalletCredit {
  lawyerId: mongoose.Types.ObjectId;
  proposalId: mongoose.Types.ObjectId;
  paymentRef: string;
  amount: number;
  platformFee: number;
}

export async function creditFractionalWalletOnce({
  lawyerId,
  proposalId,
  paymentRef,
  amount,
  platformFee,
}: FractionalWalletCredit): Promise<boolean> {
  try {
    await Wallet.updateOne(
      { lawyerId },
      {
        $setOnInsert: {
          lawyerId,
          balance: 0,
          totalEarned: 0,
          pendingBalance: 0,
          platformFeesOwed: 0,
        },
      },
      { upsert: true }
    );
  } catch (error) {
    if ((error as { code?: number }).code !== 11000) throw error;
  }

  const description = `Fractional GC engagement - ${proposalId.toString()}`;
  const creditAlreadyRecorded = {
    lawyerId,
    transactions: {
      $elemMatch: {
        type: 'credit',
        $or: [
          { paymentRef },
          { appointmentId: proposalId, description },
        ],
      },
    },
  };
  const wallet = await Wallet.findOneAndUpdate(
    {
      lawyerId,
      transactions: {
        $not: {
          $elemMatch: {
            type: 'credit',
            $or: [
              { paymentRef },
              { appointmentId: proposalId, description },
            ],
          },
        },
      },
    },
    {
      $inc: {
        balance: amount,
        totalEarned: amount,
        platformFeesOwed: platformFee,
      },
      $push: {
        transactions: {
          $each: [
            { type: 'credit', amount, description, fractionalProposalId: proposalId, paymentRef },
            {
              type: 'platform_fee',
              amount: platformFee,
              description: `Platform fee (5%) for ${description}`,
              fractionalProposalId: proposalId,
              paymentRef,
            },
          ],
        },
      },
    },
    { new: true }
  );

  if (wallet) return true;

  const credited = await Wallet.exists(creditAlreadyRecorded);
  if (credited) return false;

  throw new Error(`Fractional wallet credit could not be applied for payment ${paymentRef}`);
}
