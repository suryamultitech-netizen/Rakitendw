import { createVercelPostApp, handleDriveUpload, zipUpload } from '../../server/handlers.ts';

export const config = {
  api: {
    bodyParser: false,
  },
};

export default createVercelPostApp([zipUpload.single('file')], handleDriveUpload);
