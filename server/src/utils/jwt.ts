import jwt, { SignOptions } from 'jsonwebtoken';

const accessTokenOptions: SignOptions = {
  expiresIn: (process.env.JWT_EXPIRE || '7d') as SignOptions['expiresIn'],
};

const refreshTokenOptions: SignOptions = {
  expiresIn: (process.env.JWT_REFRESH_EXPIRE || '30d') as SignOptions['expiresIn'],
};

export const generateAccessToken = (id: string, role: string): string => {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be configured');
  return jwt.sign({ id, role }, process.env.JWT_SECRET, accessTokenOptions);
};

export const generateRefreshToken = (id: string, role: string): string => {
  if (!process.env.JWT_REFRESH_SECRET) throw new Error('JWT_REFRESH_SECRET must be configured');
  return jwt.sign({ id, role }, process.env.JWT_REFRESH_SECRET, refreshTokenOptions);
};

export const verifyRefreshToken = (token: string): jwt.JwtPayload => {
  if (!process.env.JWT_REFRESH_SECRET) throw new Error('JWT_REFRESH_SECRET must be configured');
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET) as jwt.JwtPayload;
};