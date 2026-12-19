import { callFunction } from '../lib/firebase';

export const contactService = {
  submit: ({ name, email, message }) => callFunction('submitContactMessage', { name, email, message }),
};
