const styles = {
  paid: { background: '#dcfce7', color: '#166534', label: 'Paid' },
  partial: { background: '#fef3c7', color: '#92400e', label: 'Partial' },
  overdue: { background: '#fee2e2', color: '#991b1b', label: 'Overdue' },
  unpaid: { background: '#e5e7eb', color: '#374151', label: 'Unpaid' },
  vacant: { background: '#dcfce7', color: '#166534', label: 'Vacant' },
  occupied: { background: '#dbeafe', color: '#1e40af', label: 'Occupied' },
  maintenance: { background: '#ffedd5', color: '#9a3412', label: 'Maintenance' },
  active: { background: '#dcfce7', color: '#166534', label: 'Active' },
  moved_out: { background: '#e5e7eb', color: '#374151', label: 'Moved out' },
};

export default function StatusBadge({ status }) {
  const s = styles[status] || { background: '#e5e7eb', color: '#374151', label: status };
  return (
    <span
      style={{
        background: s.background,
        color: s.color,
        padding: '3px 10px',
        borderRadius: '999px',
        fontSize: '12px',
        fontWeight: 600,
        whiteSpace: 'nowrap',
      }}
    >
      {s.label}
    </span>
  );
}