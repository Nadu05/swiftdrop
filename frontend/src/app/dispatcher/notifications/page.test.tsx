import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { NotificationItemDto } from '@/api/services/notifications.api';
import DispatcherNotificationsPage from './page';

const mockRefetch = vi.fn();
const mockMarkReadMutate = vi.fn();
const mockMarkAllMutate = vi.fn();

let mockNotifications: NotificationItemDto[] = [];
let mockIsLoading = false;
let mockIsError = false;

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/hooks/api/use-dispatcher-notifications', () => ({
  useDispatcherNotifications: () => ({
    notifications: mockNotifications,
    unreadCount: mockNotifications.filter((n) => !n.readAt).length,
    isLoading: mockIsLoading,
    isFetching: false,
    isError: mockIsError,
    error: mockIsError ? new Error('Notification service offline') : null,
    refetch: mockRefetch,
  }),
  useMarkDispatcherNotificationRead: () => ({
    mutate: mockMarkReadMutate,
    isPending: false,
    variables: undefined,
  }),
  useMarkAllDispatcherNotificationsRead: () => ({
    mutate: mockMarkAllMutate,
    isPending: false,
  }),
}));

const SAMPLE_NOTIFICATIONS: NotificationItemDto[] = [
  {
    id: 1,
    notificationCode: 'NTF-001',
    eventId: 'evt-001',
    channel: 'IN_APP',
    status: 'SENT',
    attemptCount: 1,
    title: 'Courier assigned for pickup (SD-TRK-7001)',
    message: 'Courier Kasun Dias has been assigned to collect parcel SD-TRK-7001.',
    notificationType: 'PICKUP_ASSIGNED',
    eventType: 'PICKUP_ASSIGNED',
    trackingNumber: 'SD-TRK-7001',
    createdAt: '2026-12-05T10:00:00Z',
    readAt: null,
  },
  {
    id: 2,
    notificationCode: 'NTF-002',
    eventId: 'evt-002',
    channel: 'IN_APP',
    status: 'SENT',
    attemptCount: 1,
    title: 'Transfer Manifest TRN-SEED-02 Departed',
    message: 'Manifest departed Colombo Central Hub bound for Kandy Hub.',
    notificationType: 'TRANSFER_DEPARTED',
    eventType: 'TRANSFER_MANIFEST_DEPARTED',
    trackingNumber: 'SD-SEED-2006',
    createdAt: '2026-12-05T09:00:00Z',
    readAt: '2026-12-05T09:30:00Z',
  },
  {
    id: 3,
    notificationCode: 'NTF-003',
    eventId: 'evt-003',
    channel: 'IN_APP',
    status: 'SENT',
    attemptCount: 1,
    title: 'Delivery Exception Escalated',
    message: 'Max delivery attempts reached for SD-TRK-9999.',
    notificationType: 'DELIVERY_FAILED',
    eventType: 'EXCEPTION_ESCALATED',
    trackingNumber: 'SD-TRK-9999',
    createdAt: '2026-12-05T08:00:00Z',
    readAt: null,
  },
];

describe('DispatcherNotificationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockNotifications = [...SAMPLE_NOTIFICATIONS];
    mockIsLoading = false;
    mockIsError = false;
  });

  it('renders notifications list and filters by UNREAD, READ, and category tabs', async () => {
    const user = userEvent.setup();
    render(<DispatcherNotificationsPage />);

    expect(screen.getByText('Courier assigned for pickup (SD-TRK-7001)')).toBeInTheDocument();
    expect(screen.getByText('Transfer Manifest TRN-SEED-02 Departed')).toBeInTheDocument();
    expect(screen.getByText('Delivery Exception Escalated')).toBeInTheDocument();

    // Filter UNREAD -> hides read transfer notification
    await user.click(screen.getByRole('tab', { name: 'UNREAD' }));
    expect(screen.getByText('Courier assigned for pickup (SD-TRK-7001)')).toBeInTheDocument();
    expect(screen.queryByText('Transfer Manifest TRN-SEED-02 Departed')).not.toBeInTheDocument();

    // Filter TRANSFERS -> shows only transfer notification
    await user.click(screen.getByRole('tab', { name: 'TRANSFERS' }));
    expect(screen.getByText('Transfer Manifest TRN-SEED-02 Departed')).toBeInTheDocument();
    expect(screen.queryByText('Delivery Exception Escalated')).not.toBeInTheDocument();
  });

  it('filters notifications by search query and clears search', async () => {
    const user = userEvent.setup();
    render(<DispatcherNotificationsPage />);

    const searchInput = screen.getByLabelText('Search notifications');
    await user.type(searchInput, 'SD-TRK-9999');

    expect(screen.getByText('Delivery Exception Escalated')).toBeInTheDocument();
    expect(screen.queryByText('Courier assigned for pickup (SD-TRK-7001)')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText('Courier assigned for pickup (SD-TRK-7001)')).toBeInTheDocument();
  });

  it('expands a notification record to reveal message, deep link, and Mark as Read action', async () => {
    const user = userEvent.setup();
    render(<DispatcherNotificationsPage />);

    // Collapsed by default: message is hidden
    expect(
      screen.queryByText('Courier Kasun Dias has been assigned to collect parcel SD-TRK-7001.')
    ).not.toBeInTheDocument();

    const expandButtons = screen.getAllByRole('button', { name: 'Show notification details' });
    await user.click(expandButtons[0]);

    expect(
      screen.getByText('Courier Kasun Dias has been assigned to collect parcel SD-TRK-7001.')
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View Pickup Queue/i })).toHaveAttribute(
      'href',
      '/dispatcher/deliveries'
    );

    await user.click(screen.getByRole('button', { name: 'Mark as Read' }));
    expect(mockMarkReadMutate).toHaveBeenCalledWith(1, expect.any(Object));
  });

  it('calls markAllMutation with all unread notifications when Mark All as Read is clicked', async () => {
    const user = userEvent.setup();
    render(<DispatcherNotificationsPage />);

    await user.click(screen.getByRole('button', { name: 'Mark All as Read' }));
    expect(mockMarkAllMutate).toHaveBeenCalledTimes(1);
    const [unreadArg] = mockMarkAllMutate.mock.calls[0];
    expect(unreadArg).toHaveLength(2);
  });

  it('shows empty and error states cleanly', () => {
    mockNotifications = [];
    const { rerender } = render(<DispatcherNotificationsPage />);
    expect(screen.getByText('No notifications yet')).toBeInTheDocument();

    mockIsError = true;
    rerender(<DispatcherNotificationsPage />);
    expect(screen.getByText('Unable to load notifications')).toBeInTheDocument();
    expect(screen.getByText('Notification service offline')).toBeInTheDocument();
  });
});
