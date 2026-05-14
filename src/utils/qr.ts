import QRCode from 'qrcode';

export interface QRCodeOptions {
  width?: number;
  margin?: number;
  errorCorrectionLevel?: 'L' | 'M' | 'Q' | 'H';
}

export const generateQRCode = async (
  data: string,
  options: QRCodeOptions = {}
): Promise<string> => {
  const defaultOptions = {
    width: 300,
    margin: 2,
    errorCorrectionLevel: 'M' as const,
    ...options,
  };

  try {
    // Generate as base64 data URL
    const qrCodeDataURL = await QRCode.toDataURL(data, defaultOptions);
    return qrCodeDataURL;
  } catch (error) {
    throw new Error(`Failed to generate QR code: ${error}`);
  }
};

export const generateQRCodeBuffer = async (
  data: string,
  options: QRCodeOptions = {}
): Promise<Buffer> => {
  const defaultOptions = {
    width: 300,
    margin: 2,
    errorCorrectionLevel: 'M' as const,
    ...options,
  };

  try {
    const buffer = await QRCode.toBuffer(data, defaultOptions);
    return buffer;
  } catch (error) {
    throw new Error(`Failed to generate QR code buffer: ${error}`);
  }
};
