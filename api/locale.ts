import { createVercelGetApp, handleDetectLocale } from '../server/handlers.ts';

export default createVercelGetApp(handleDetectLocale);
