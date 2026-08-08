import { UserWithRoles } from '../modules/users/users.service';

declare global {
  namespace Express {
    interface Request {
      user?: UserWithRoles;
    }
  }
}

export {};
