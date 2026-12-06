import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DispatcherSidebar from './DispatcherSidebar';

let mockPathname = '/dispatcher/dashboard';
let mockUnreadCount = 0;

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
}));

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
    unreadCount: mockUnreadCount,
    notifications: [],
  }),
}));

describe('DispatcherSidebar', () => {
  beforeEach(() => {
    mockPathname = '/dispatcher/dashboard';
    mockUnreadCount = 0;
  });

  const renderSidebar = (overrides: Partial<React.ComponentProps<typeof DispatcherSidebar>> = {}) => {
    const props: React.ComponentProps<typeof DispatcherSidebar> = {
      id: 'dispatcher-sidebar',
      isOpen: false,
      isCollapsed: false,
      onToggleCollapse: vi.fn(),
      onClose: vi.fn(),
      onNavigate: vi.fn(),
      onLogout: vi.fn(),
      ...overrides,
    };
    return { ...render(<DispatcherSidebar {...props} />), props };
  };

  it('renders all Dispatcher navigation items and brand subtitle without Settings or user role', () => {
    renderSidebar();

    expect(screen.getByText('SwiftDrop')).toBeInTheDocument();
    expect(screen.getByText('DISPATCH PORTAL')).toBeInTheDocument();

    for (const label of [
      'Overview',
      'Unassigned Deliveries',
      'Assignments',
      'Active Deliveries',
      'Inter-Branch Transfers',
      'Delivery History',
      'Notifications',
      'Couriers',
      'User Management',
      'Reports & Analytics',
      'Logout',
    ]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }

    expect(screen.queryByText('Settings')).not.toBeInTheDocument();
    expect(screen.queryByText(/Role:/i)).not.toBeInTheDocument();
  });

  it('marks the active route with aria-current="page" including nested routes', () => {
    mockPathname = '/dispatcher/transfers/TRN-001';
    renderSidebar();

    const transfersLink = screen.getByRole('link', { name: 'Inter-Branch Transfers' });
    expect(transfersLink).toHaveAttribute('aria-current', 'page');

    const overviewLink = screen.getByRole('link', { name: 'Overview' });
    expect(overviewLink).not.toHaveAttribute('aria-current');
  });

  it('displays unread notifications badge and caps it at 99+', () => {
    mockUnreadCount = 12;
    const { rerender } = renderSidebar();
    expect(screen.getByLabelText('12 unread notifications')).toHaveTextContent('12');

    mockUnreadCount = 125;
    rerender(
      <DispatcherSidebar
        id="dispatcher-sidebar"
        isOpen={false}
        onClose={vi.fn()}
        onNavigate={vi.fn()}
        onLogout={vi.fn()}
      />
    );
    expect(screen.getByLabelText('125 unread notifications')).toHaveTextContent('99+');
  });

  it('invokes onLogout, onToggleCollapse, and onNavigate callbacks', async () => {
    const user = userEvent.setup();
    const { props } = renderSidebar();

    await user.click(screen.getByRole('button', { name: 'Logout' }));
    expect(props.onLogout).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(props.onToggleCollapse).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('link', { name: 'Couriers' }));
    expect(props.onNavigate).toHaveBeenCalledTimes(1);
  });
});
