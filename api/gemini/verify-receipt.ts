import { createVercelPostApp, handleVerifyReceipt, receiptUpload } from '../../server/handlers.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default createVercelPostApp([receiptUpload.single('file')], handleVerifyReceipt);
