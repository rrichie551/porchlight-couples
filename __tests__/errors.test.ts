import { friendly } from '../src/ui/errors';
import { ApiError } from '../shared/types';

it('shows our own messages and hides system ones', () => {
  expect(friendly(new ApiError('invalid_code', 'That code didn’t work.'))).toBe('That code didn’t work.');
  const sys = Object.assign(new Error("Calling the 'setValueWithKeyAsync' function has failed"), { code: 'ERR_KEY_CHAIN' });
  expect(friendly(sys)).toBe('Something went wrong. Please try again.');
  expect(friendly('x')).toBe('Something went wrong. Please try again.');
});
