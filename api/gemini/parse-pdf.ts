import { createVercelPostApp, handleParsePdf, pdfUpload } from '../../server/handlers.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default createVercelPostApp([pdfUpload.single('file')], handleParsePdf);
