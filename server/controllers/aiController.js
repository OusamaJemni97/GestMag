import { processMessage } from '../services/aiService.js';

export const chat = async (req, res) => {
  try {
    const { message, history, context } = req.body;

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return res.status(400).json({
        success: false,
        error: 'الرجاء إرسال رسالة صالحة.',
      });
    }

    const result = await processMessage(message.trim(), history || [], context);

    return res.json({
      success: true,
      ...result,
    });
  } catch (err) {
    console.error('❌ AI Chat Error:', err);
    return res.status(500).json({
      success: false,
      error: 'حدث خطأ أثناء معالجة طلبك.',
    });
  }
};
