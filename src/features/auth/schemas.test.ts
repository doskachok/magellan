import { signUpSchema } from './schemas';

const isValid = (password: string) =>
  signUpSchema.isValid({ username: 'newbie', email: 'new@test.com', password, passwordConfirmation: password });

it.each([
  [7, false],
  [8, true],
  [17, true],
  [200, true],
])('a %i character password: %s', async (length, valid) => {
  expect(await isValid('Aa1'.padEnd(length, 'x'))).toBe(valid);
});
