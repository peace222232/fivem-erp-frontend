import { UserCheck, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Table, THead, TBody, TR, TH, TD } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ConfirmDialog } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { useAuth, useBranch } from '@/context/AuthContext';
import { resource } from '@/api/http';
import { useMasterList } from '@/hooks/useMasterList';
import { apiError } from '@/lib/utils';
import MasterShell from './MasterShell';
import PartyFormDialog from './PartyFormDialog';
import ResetPasswordDialog from './ResetPasswordDialog';
import RowActions from './RowActions';
import EmptyState from '@/components/ui/empty-state';

const yn = (v) => <Badge variant={v ? 'success' : 'muted'}>{v ? 'Y' : 'N'}</Badge>;

const VAT_DROP = new Set(['serviceTaxNo', 'stateCode', 'gstNo']);
/** Dubai: TRN, P.O. Box and emirate instead of PAN, GST, PIN and state. Bandar Abbas: Tax No, P.O. Box and province. */
const toVatColumns = (cols, { taxNoWord, regionWord }) => {
  const swap = {
    panNo: { key: 'trn', label: taxNoWord, className: 'font-mono' },
    pincode: { key: 'poBox', label: 'P.O. Box' },
    state: { key: 'emirate', label: regionWord },
  };
  return cols.filter((c) => !VAT_DROP.has(c.key)).map((c) => swap[c.key] || c);
};

/**
 * Generic list page for Client and Consignee masters.
 * `columns` follows the column order of the reference screens.
 */
export default function PartyMaster({ config }) {
  const { label, path, codeField, nameField } = config;
  const branch = useBranch();
  const columns = branch.isVat ? toVatColumns(config.columns, branch) : config.columns;
  const api = useMemo(() => resource(path), [path]);
  const list = useMasterList(api);
  const { isAdmin } = useAuth();
  const toast = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [toReset, setToReset] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      const res = await api.remove(toDelete._id);
      toast.success(res.message);
      setToDelete(null);
      list.reload();
    } catch (err) {
      toast.error(apiError(err));
    } finally {
      setDeleting(false);
    }
  };

  const renderCell = (row, col) => {
    if (col.render) return col.render(row);
    const v = row[col.key];
    return v === '' || v == null ? <span className="text-slate-300">—</span> : v;
  };

  const allColumns = [
    ...columns,
    { key: 'portalUserId', label: 'User ID', render: (r) => <span className="font-mono">{r.portalUserId || r[codeField]}</span> },
    {
      key: 'portalPasswordSet',
      label: 'Password',
      render: (r) => <Badge variant={r.portalPasswordSet ? 'success' : 'warning'}>{r.portalPasswordSet ? 'Set' : 'Not set'}</Badge>,
    },
    { key: 'mail', label: 'Mail', render: (r) => yn(r.mail) },
  ];

  return (
    <>
      <MasterShell
        title={`${label}'s Detail`}
        icon={config.isConsignee ? UserCheck : Users}
        list={list}
        onAdd={openNew}
        searchPlaceholder={`Search code, name, city, ${branch.isVat ? branch.taxNoWord : 'GST'}…`}
      >
        <Table>
          <THead>
            <tr>
              <TH className="sticky left-0 z-10 bg-sand-100">Actions</TH>
              {allColumns.map((c) => <TH key={c.key}>{c.label}</TH>)}
            </tr>
          </THead>
          <TBody>
            {list.data.map((row) => (
              <TR key={row._id}>
                <TD className="sticky left-0 z-10 bg-surface">
                  <RowActions
                    onEdit={() => {
                      setEditing(row);
                      setFormOpen(true);
                    }}
                    onReset={isAdmin ? () => setToReset(row) : undefined}
                    onDelete={isAdmin ? () => setToDelete(row) : undefined}
                  />
                </TD>
                {allColumns.map((c) => (
                  <TD key={c.key} className={c.className}>{renderCell(row, c)}</TD>
                ))}
              </TR>
            ))}
            {!list.loading && list.data.length === 0 && (
              <tr>
                <td colSpan={allColumns.length + 1} className="p-0">
                  <EmptyState icon={Users}>
                  {list.search ? 'No records match your search.' : `No ${label.toLowerCase()}s yet. Click Add New to create one.`}
                  </EmptyState>
                </td>
              </tr>
            )}
          </TBody>
        </Table>
      </MasterShell>

      <PartyFormDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          list.reload();
        }}
        api={api}
        record={editing}
        config={config}
        isAdmin={isAdmin}
      />

      <ResetPasswordDialog
        open={Boolean(toReset)}
        record={toReset}
        codeField={codeField}
        api={api}
        onClose={() => setToReset(null)}
        onSaved={() => {
          setToReset(null);
          list.reload();
        }}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title={`Delete ${label}?`}
        message={toDelete ? `${toDelete[codeField]} – ${toDelete[nameField]} will be permanently deleted. This cannot be undone.` : ''}
      />
    </>
  );
}
