import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../../config';
import { findUserByUsername, createUser, listUsers, UserWithRoles } from '../users/users.service';

export async function register(input: {
  username: string;
  email?: string;
  password: string;
  displayName?: string;
  roleNames?: string[];
}) {
  const passwordHash = await bcrypt.hash(input.password, 10);
  return createUser({ ...input, passwordHash });
}

export async function login(username: string, password: string) {
  const user = await findUserByUsername(username);
  if (!user) throw new Error('Invalid credentials');
  if (!user.isActive) throw new Error('User is disabled');
  if (!user.passwordHash) throw new Error('Invalid credentials');

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) throw new Error('Invalid credentials');

  const token = jwt.sign(
    {
      userId: user.id,
      username: user.username,
      roles: user.roles,
      permissions: user.permissions,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn } as jwt.SignOptions
  );

  const { passwordHash, ...publicUser } = user;
  return { token, user: publicUser };
}

export async function getUserList() {
  return listUsers();
}
