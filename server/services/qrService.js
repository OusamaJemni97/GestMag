import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

const SECRET_KEY = process.env.QR_SECRET || 'default_qr_secret_key_change_me';

/**
 * Sign data using HMAC-SHA256
 * @param {Object|String} data 
 * @returns {String} signature
 */
export const signData = (data) => {
    const stringData = typeof data === 'string' ? data : JSON.stringify(data);
    return crypto.createHmac('sha256', SECRET_KEY).update(stringData).digest('hex');
};

/**
 * Verify signature for data
 * @param {Object|String} data 
 * @param {String} signature 
 * @returns {Boolean}
 */
export const verifySignature = (data, signature) => {
    const expectedSignature = signData(data);
    const sigBuffer = Buffer.from(signature, 'hex');
    const expBuffer = Buffer.from(expectedSignature, 'hex');
    if (sigBuffer.length !== expBuffer.length) return false;
    return crypto.timingSafeEqual(sigBuffer, expBuffer);
};

/**
 * Generate Internal QR Data
 * @param {String} uuid 
 * @returns {Object} { id, sig }
 */
export const generateInternalQR = (uuid) => {
    const sig = signData(uuid);
    return { id: uuid, sig };
};

/**
 * Generate Final QR Data (Snapshot)
 * @param {Object} snapshot 
 * @returns {Object} { data, sig }
 */
export const generateFinalQR = (snapshot) => {
    const sig = signData(snapshot);
    return { data: snapshot, sig };
};
