import React, { useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  InputAdornment,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import {
  Add as AddIcon,
  Archive as ArchiveIcon,
  Delete as DeleteIcon,
  Edit as EditIcon,
  Search as SearchIcon,
  Unarchive as UnarchiveIcon
} from '@mui/icons-material';
import SettingsContext from '../context/SettingsContext';

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  notes: '',
  status: 'Active'
};

function ClientsPage() {
  const { t } = useTranslation('clients');
  const { settings } = useContext(SettingsContext);
  const currency = settings.currency_symbol || '$';

  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingClient, setEditingClient] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [saving, setSaving] = useState(false);
  const [clientToDelete, setClientToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const money = (value) => `${currency}${Number(value || 0).toFixed(2)}`;

  const loadClients = async () => {
    const response = await fetch('/api/clients');
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || t('errors.load'));
    }

    setClients(data.clients || []);
  };

  useEffect(() => {
    loadClients()
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filteredClients = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return clients;

    return clients.filter((client) => (
      [client.name, client.phone, client.email]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term))
    ));
  }, [clients, search]);

  const openAdd = () => {
    setEditingClient(null);
    setForm({ ...EMPTY_FORM });
    setDialogOpen(true);
  };

  const openEdit = (client) => {
    setEditingClient(client);
    setForm({
      name: client.name || '',
      phone: client.phone || '',
      email: client.email || '',
      notes: client.notes || '',
      status: client.status || 'Active'
    });
    setDialogOpen(true);
  };

  const updateForm = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSave = async () => {
    if (!form.name.trim()) return;

    setSaving(true);
    setError(null);

    try {
      const response = await fetch(
        editingClient ? `/api/clients/${editingClient.id}` : '/api/clients',
        {
          method: editingClient ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(form)
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || t('errors.save'));
      }

      await loadClients();
      setDialogOpen(false);
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (client) => {
    setError(null);

    try {
      const response = await fetch(`/api/clients/${client.id}/toggle-status`, { method: 'PATCH' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('errors.save'));
      await loadClients();
    } catch (statusError) {
      setError(statusError.message);
    }
  };

  const confirmDelete = async () => {
    if (!clientToDelete) return;

    setDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/clients/${clientToDelete.id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('errors.delete'));

      setClientToDelete(null);
      await loadClients();
    } catch (deleteError) {
      setError(deleteError.message);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 2, flexWrap: 'wrap', mb: 3 }}>
        <Box>
          <Typography variant="h4" component="h1">{t('title')}</Typography>
          <Typography variant="body2" color="text.secondary">{t('subtitle')}</Typography>
        </Box>
        <Button variant="contained" startIcon={<AddIcon />} onClick={openAdd}>
          {t('add')}
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Paper sx={{ p: 3 }}>
        <TextField
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('search')}
          size="small"
          fullWidth
          sx={{ mb: 2, maxWidth: 420 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            )
          }}
        />

        {filteredClients.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>
            {t('empty')}
          </Typography>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('table.name')}</TableCell>
                  <TableCell>{t('table.contact')}</TableCell>
                  <TableCell align="right">{t('table.quotes')}</TableCell>
                  <TableCell align="right">{t('table.purchases')}</TableCell>
                  <TableCell>{t('table.status')}</TableCell>
                  <TableCell align="right">{t('table.actions')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {filteredClients.map((client) => (
                  <TableRow key={client.id}>
                    <TableCell>
                      <Typography fontWeight="medium">{client.name}</Typography>
                      {client.notes && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {client.notes}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2">{client.phone || '-'}</Typography>
                      {client.email && (
                        <Typography variant="caption" color="text.secondary" display="block">
                          {client.email}
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell align="right">{client.quotes_count}</TableCell>
                    <TableCell align="right">
                      <Typography fontWeight="bold">{money(client.total_purchases)}</Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {t('table.sales', { count: client.sales_count })}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={client.status === 'Active' ? t('status.active') : t('status.archived')}
                        color={client.status === 'Active' ? 'success' : 'default'}
                        variant={client.status === 'Active' ? 'filled' : 'outlined'}
                      />
                    </TableCell>
                    <TableCell align="right">
                      <IconButton size="small" onClick={() => openEdit(client)} aria-label={t('actions.edit')}>
                        <EditIcon fontSize="small" />
                      </IconButton>
                      <IconButton size="small" onClick={() => toggleStatus(client)} aria-label={t('actions.archive')}>
                        {client.status === 'Active' ? <ArchiveIcon fontSize="small" /> : <UnarchiveIcon fontSize="small" />}
                      </IconButton>
                      <IconButton size="small" color="error" onClick={() => setClientToDelete(client)} aria-label={t('actions.delete')}>
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{editingClient ? t('dialog.editTitle') : t('dialog.addTitle')}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            margin="dense"
            label={t('dialog.name')}
            fullWidth
            value={form.name}
            onChange={(event) => updateForm('name', event.target.value)}
            required
          />
          <TextField
            margin="dense"
            label={t('dialog.phone')}
            fullWidth
            value={form.phone}
            onChange={(event) => updateForm('phone', event.target.value)}
          />
          <TextField
            margin="dense"
            label={t('dialog.email')}
            type="email"
            fullWidth
            value={form.email}
            onChange={(event) => updateForm('email', event.target.value)}
          />
          <TextField
            margin="dense"
            label={t('dialog.notes')}
            fullWidth
            multiline
            minRows={2}
            value={form.notes}
            onChange={(event) => updateForm('notes', event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDialogOpen(false)}>{t('actions.cancel')}</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving || !form.name.trim()}>
            {saving ? t('actions.saving') : t('actions.save')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(clientToDelete)} onClose={() => setClientToDelete(null)}>
        <DialogTitle>{t('deleteDialog.title')}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t('deleteDialog.content', { name: clientToDelete?.name || '' })}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setClientToDelete(null)}>{t('actions.cancel')}</Button>
          <Button color="error" onClick={confirmDelete} disabled={deleting}>
            {deleting ? t('actions.deleting') : t('actions.delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default ClientsPage;
