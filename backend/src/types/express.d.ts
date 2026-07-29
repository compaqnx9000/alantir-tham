import { User } from '../modules/users/users.service';

declare global {
  namespace Express {
    interface Request {
      user?: User;
    }
  }
}

export {};
