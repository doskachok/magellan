import toast from 'react-hot-toast';
import { errorToastMiddleware } from './errors';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn() } }));

const rejected = (endpointName: string) => ({
  type: 'api/executeQuery/rejected',
  payload: { status: 404, data: { detail: 'Entity wasn\'t found: TransactionGroup' } },
  meta: { rejectedWithValue: true, requestStatus: 'rejected', requestId: 'r1', aborted: false, condition: false, arg: { endpointName } },
  error: { message: 'Rejected' },
});

const run = (action: unknown) => errorToastMiddleware({} as never)(() => undefined)(action);

describe('errorToastMiddleware', () => {
  beforeEach(() => vi.mocked(toast.error).mockClear());

  it('toasts failed requests', () => {
    run(rejected('getGroup'));

    expect(toast.error).toHaveBeenCalledWith("Entity wasn't found: TransactionGroup", expect.anything());
  });

  it('stays quiet for an invite link that no longer works, since its page explains that', () => {
    run(rejected('getInvite'));

    expect(toast.error).not.toHaveBeenCalled();
  });
});
