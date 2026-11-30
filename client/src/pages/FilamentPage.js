import React, { useState, useEffect, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Button,
  Card,
  CardContent,
  Grid,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  IconButton,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  InputAdornment,
  Tabs,
  Tab,
  Alert,
  Popover
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Archive as ArchiveIcon,
  Unarchive as UnarchiveIcon,
  FilterList as FilterIcon,
  ArrowUpward as ArrowUpIcon,
  ArrowDownward as ArrowDownIcon
} from '@mui/icons-material';
import SettingsContext from '../context/SettingsContext';

function FilamentPage() {
  const { t } = useTranslation('filaments');
  const [filaments, setFilaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [spoolmanWarningDialogOpen, setSpoolmanWarningDialogOpen] = useState(false);
  const [currentFilament, setCurrentFilament] = useState(null);
  const [tabValue, setTabValue] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState(null);

  // Sorting state
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  // Filtering state
  const [filterConfig, setFilterConfig] = useState({});
  const [filterAnchorEl, setFilterAnchorEl] = useState(null);
  const [currentFilterColumn, setCurrentFilterColumn] = useState(null);

  const { settings } = useContext(SettingsContext);

  // Form state
  const [formData, setFormData] = useState({
    name: '',
    type: '',
    diameter: 1.75,
    spool_weight: 1000,
    spool_price: 0,
    density: '',
    price_per_kg: 0,
    color: '',
    tone: '#ffffff',
    link: '',
    status: 'Active'
  });

  // Fetch filaments from API
  useEffect(() => {
    const fetchFilaments = async () => {
      try {
        const response = await fetch('/api/filaments');
        if (!response.ok) {
          throw new Error(t('errors.fetch'));
        }
        const data = await response.json();
        setFilaments(data);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching filaments:', error);
        setError(error.message);
        setLoading(false);
      }
    };

    fetchFilaments();
  }, []);

  // Handle tab change
  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  // Open dialog to add new filament
  const handleAddFilament = () => {
    setCurrentFilament(null);
    setFormData({
      name: '',
      type: '',
      diameter: 1.75,
      spool_weight: 1000,
      spool_price: 0,
      density: '',
      price_per_kg: 0,
      color: '',
      tone: '#ffffff',
      link: '',
      status: 'Active'
    });
    setDialogOpen(true);
  };

  // Open dialog to edit filament
  const handleEditFilament = (filament) => {
    setCurrentFilament(filament);
    setFormData({
      name: filament.name,
      type: filament.type,
      diameter: filament.diameter,
      spool_weight: filament.spool_weight,
      spool_price: filament.spool_price,
      density: filament.density || '',
      price_per_kg: filament.price_per_kg,
      color: filament.color || '',
      tone: filament.tone || '#ffffff',
      link: filament.link || '',
      status: filament.status
    });
    setDialogOpen(true);
  };

  // Close dialog
  const handleCloseDialog = () => {
    setDialogOpen(false);
  };

  // Handle form input change
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });

    // Auto-calculate price per kg when spool price or weight changes
    if (name === 'spool_price' || name === 'spool_weight') {
      const spoolPrice = name === 'spool_price' ? parseFloat(value) || 0 : parseFloat(formData.spool_price) || 0;
      const spoolWeight = name === 'spool_weight' ? parseFloat(value) || 0 : parseFloat(formData.spool_weight) || 0;

      if (spoolWeight > 0) {
        const pricePerKg = (spoolPrice / spoolWeight) * 1000;
        setFormData(prev => ({ ...prev, price_per_kg: pricePerKg.toFixed(2) }));
      }
    }
  };

  // Handle form submission
  const handleSubmit = async () => {
    // Check if this is a Spoolman-synced filament being edited
    if (currentFilament && currentFilament.spoolman_synced) {
      setSpoolmanWarningDialogOpen(true);
      return;
    }

    await saveFilament();
  };

  // Actual save function after confirmation
  const saveFilament = async () => {
    try {
      const url = currentFilament
        ? `/api/filaments/${currentFilament.id}`
        : '/api/filaments';

      const method = currentFilament ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error(t(currentFilament ? 'errors.update' : 'errors.create'));
      }

      const data = await response.json();

      if (currentFilament) {
        // Update filament in list
        setFilaments(filaments.map(f => f.id === data.id ? data : f));
      } else {
        // Add new filament to list
        setFilaments([data, ...filaments]);
      }

      handleCloseDialog();
      setSpoolmanWarningDialogOpen(false);
    } catch (error) {
      console.error('Error saving filament:', error);
      setError(error.message);
    }
  };

  // Close Spoolman warning dialog
  const handleCloseSpoolmanWarningDialog = () => {
    setSpoolmanWarningDialogOpen(false);
  };

  // Open delete confirmation dialog
  const handleDeleteClick = (filament) => {
    setCurrentFilament(filament);
    setDeleteDialogOpen(true);
  };

  // Close delete confirmation dialog
  const handleCloseDeleteDialog = () => {
    setDeleteDialogOpen(false);
    setCurrentFilament(null);
  };

  // Handle filament deletion
  const handleDeleteFilament = async () => {
    if (!currentFilament) return;

    try {
      const response = await fetch(`/api/filaments/${currentFilament.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || t('errors.delete'));
      }

      // Remove deleted filament from the list
      setFilaments(filaments.filter(f => f.id !== currentFilament.id));
      handleCloseDeleteDialog();
    } catch (error) {
      console.error('Error deleting filament:', error);
      setError(error.message);
      handleCloseDeleteDialog();
    }
  };

  // Handle toggle archive/unarchive
  const handleToggleArchive = async (filament) => {
    try {
      const response = await fetch(`/api/filaments/${filament.id}/toggle-status`, {
        method: 'PATCH',
      });

      if (!response.ok) {
        throw new Error(t('errors.toggleStatus'));
      }

      const data = await response.json();

      // Update filament in list
      setFilaments(filaments.map(f => f.id === data.id ? data : f));
    } catch (error) {
      console.error('Error toggling filament status:', error);
      setError(error.message);
    }
  };

  // Sync spools from Spoolman
  const syncSpoolmanSpools = async () => {
    setSyncing(true);
    setSyncStatus(null);

    try {
      const response = await fetch('/api/spoolman/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      const data = await response.json();

      if (response.ok) {
        setSyncStatus({
          success: true,
          message: t('messages.syncSuccess', {
            message: data.message,
            added: data.added,
            updated: data.updated
          })
        });

        // Refresh filaments list after successful sync
        const filamentsResponse = await fetch('/api/filaments');
        if (filamentsResponse.ok) {
          const filamentsData = await filamentsResponse.json();
          setFilaments(filamentsData);
        }
      } else {
        setSyncStatus({ success: false, message: data.error || t('errors.sync') });
      }
    } catch (error) {
      console.error('Error syncing spools from Spoolman:', error);
      setSyncStatus({ success: false, message: error.message });
    } finally {
      setSyncing(false);

      // Clear sync status after 5 seconds
      setTimeout(() => {
        setSyncStatus(null);
      }, 5000);
    }
  };

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography>{t('loading')}</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography color="error">{t('error', { message: error })}</Typography>
      </Box>
    );
  }

  // Sort function
  const sortedData = (data) => {
    if (sortConfig.key) {
      return [...data].sort((a, b) => {
        // Handle numeric fields
        if (['price_per_kg', 'spool_price', 'spool_weight', 'diameter'].includes(sortConfig.key)) {
          if (sortConfig.direction === 'asc') {
            return parseFloat(a[sortConfig.key]) - parseFloat(b[sortConfig.key]);
          }
          return parseFloat(b[sortConfig.key]) - parseFloat(a[sortConfig.key]);
        }

        // Handle string fields
        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === 'asc' ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === 'asc' ? 1 : -1;
        }
        return 0;
      });
    }
    return data;
  };

  // Request sort handler
  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  // Filter handlers
  const handleFilterClick = (event, column) => {
    setCurrentFilterColumn(column);
    setFilterAnchorEl(event.currentTarget);
  };

  const handleFilterClose = () => {
    setFilterAnchorEl(null);
  };

  const handleFilterChange = (event) => {
    const { value } = event.target;
    setFilterConfig(prev => ({
      ...prev,
      [currentFilterColumn]: value
    }));
  };

  const handleFilterClear = () => {
    setFilterConfig(prev => {
      const newConfig = { ...prev };
      delete newConfig[currentFilterColumn];
      return newConfig;
    });
    handleFilterClose();
  };

  // Filter filaments based on active tab and filter config
  const filteredFilaments = filaments.filter(filament => {
    // First filter by tab (active/archived)
    if (tabValue === 0 && filament.status !== 'Active') return false;
    if (tabValue === 1 && filament.status !== 'Archived') return false;

    // Then apply column filters
    return Object.entries(filterConfig).every(([key, value]) => {
      if (!value) return true;

      const itemValue = String(filament[key]).toLowerCase();
      return itemValue.includes(value.toLowerCase());
    });
  });

  // Apply sorting to filtered data
  const sortedFilaments = sortedData(filteredFilaments);

  // Map API column keys to translated table header labels
  const columnLabels = {
    color: t('table.color'),
    name: t('table.name'),
    type: t('table.type'),
    diameter: t('table.diameter'),
    spool_weight: t('table.spoolWeight'),
    spool_price: t('table.spoolPrice'),
    price_per_kg: t('table.pricePerKg')
  };

  const sortableHeader = (key, label) => (
    <Box sx={{ display: 'flex', alignItems: 'center' }}>
      <Box sx={{ cursor: 'pointer' }} onClick={() => requestSort(key)}>
        {label}
        {sortConfig.key === key && (
          sortConfig.direction === 'asc' ? <ArrowUpIcon fontSize="small" /> : <ArrowDownIcon fontSize="small" />
        )}
      </Box>
      <IconButton size="small" onClick={(e) => handleFilterClick(e, key)}>
        <FilterIcon fontSize="small" color={filterConfig[key] ? 'primary' : 'inherit'} />
      </IconButton>
    </Box>
  );

  return (
    <Box>
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" component="h1" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          {t('title')}
        </Typography>
        <Box sx={{ display: 'flex', gap: 2 }}>
          {settings && settings.spoolman_sync_enabled === 'true' && (
            <Button
              variant="outlined"
              color="secondary"
              onClick={syncSpoolmanSpools}
              disabled={syncing}
            >
              {syncing ? t('actions.syncing') : t('actions.sync')}
            </Button>
          )}
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleAddFilament}
          >
            {t('actions.add')}
          </Button>
        </Box>
      </Box>

      {syncStatus && (
        <Box sx={{ mb: 2 }}>
          <Alert
            severity={syncStatus.success ? "success" : "error"}
            onClose={() => setSyncStatus(null)}
          >
            {syncStatus.message}
          </Alert>
        </Box>
      )}

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab label={t('tabs.active')} />
          <Tab label={t('tabs.archived')} />
        </Tabs>
      </Box>

      {sortedFilaments.length === 0 ? (
        <Card sx={{ mb: 4, backgroundColor: 'background.paper' }}>
          <CardContent>
            <Typography variant="h6" align="center" sx={{ py: 4 }}>
              {tabValue === 0
                ? t('empty.active')
                : t('empty.archived')}
            </Typography>
            {tabValue === 0 && (
              <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                <Button
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={handleAddFilament}
                >
                  {t('actions.add')}
                </Button>
              </Box>
            )}
          </CardContent>
        </Card>
      ) : (
        <TableContainer component={Paper} sx={{ backgroundColor: 'background.paper', overflowX: 'auto' }}>
          <Table sx={{ minWidth: 900 }}>
            <TableHead>
              <TableRow>
                <TableCell>{t('table.tone')}</TableCell>
                <TableCell>{sortableHeader('color', t('table.color'))}</TableCell>
                <TableCell>{sortableHeader('name', t('table.name'))}</TableCell>
                <TableCell>{sortableHeader('type', t('table.type'))}</TableCell>
                <TableCell>{sortableHeader('diameter', t('table.diameter'))}</TableCell>
                <TableCell>{sortableHeader('spool_weight', t('table.spoolWeight'))}</TableCell>
                <TableCell>{sortableHeader('spool_price', t('table.spoolPrice'))}</TableCell>
                <TableCell>{sortableHeader('price_per_kg', t('table.pricePerKg'))}</TableCell>
                <TableCell align="center">{t('table.actions')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sortedFilaments.map((filament) => (
                <TableRow key={filament.id}>
                  <TableCell>
                    <Box
                      sx={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        backgroundColor: filament.tone || '#ffffff',
                        border: '1px solid rgba(255, 255, 255, 0.23)'
                      }}
                    />
                  </TableCell>
                  <TableCell sx={{ maxWidth: { xs: '80px', sm: '140px' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {filament.color}
                  </TableCell>
                  <TableCell sx={{ maxWidth: { xs: '120px', sm: '220px' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {filament.name}
                  </TableCell>
                  <TableCell sx={{ maxWidth: { xs: '60px', sm: '120px' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{filament.type}</TableCell>
                  <TableCell>{t('values.millimeters', { value: filament.diameter })}</TableCell>
                  <TableCell>{t('values.grams', { value: filament.spool_weight })}</TableCell>
                  <TableCell>{settings.currency_symbol}{Number(filament.spool_price).toFixed(2)}</TableCell>
                  <TableCell>{settings.currency_symbol}{Number(filament.price_per_kg).toFixed(2)}</TableCell>
                  <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                    <IconButton
                      color="primary"
                      size="small"
                      onClick={() => handleEditFilament(filament)}
                      title={t('actions.edit')}
                    >
                      <EditIcon />
                    </IconButton>
                    <IconButton
                      color="primary"
                      size="small"
                      onClick={() => handleToggleArchive(filament)}
                      title={filament.status === 'Active' ? t('actions.archive') : t('actions.unarchive')}
                    >
                      {filament.status === 'Active' ? <ArchiveIcon /> : <UnarchiveIcon />}
                    </IconButton>
                    <IconButton
                      color="error"
                      size="small"
                      onClick={() => handleDeleteClick(filament)}
                      title={t('actions.delete')}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Add/Edit Filament Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>{currentFilament ? t('dialog.editTitle') : t('dialog.addTitle')}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 1 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                name="name"
                label={t('dialog.name')}
                value={formData.name}
                onChange={handleInputChange}
                fullWidth
                required
                placeholder={t('dialog.namePlaceholder')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="type"
                label={t('dialog.materialType')}
                value={formData.type}
                onChange={handleInputChange}
                fullWidth
                required
                placeholder={t('dialog.materialTypePlaceholder')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="color"
                label={t('dialog.color')}
                value={formData.color}
                onChange={handleInputChange}
                fullWidth
                required
                placeholder={t('dialog.colorPlaceholder')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="tone"
                label={t('dialog.tone')}
                type="color"
                value={formData.tone}
                onChange={handleInputChange}
                fullWidth
                required
                sx={{
                  '& input': {
                    height: 40,
                    cursor: 'pointer'
                  }
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="diameter"
                label={t('dialog.diameter')}
                type="number"
                value={formData.diameter}
                onChange={handleInputChange}
                fullWidth
                required
                InputProps={{
                  endAdornment: <InputAdornment position="end">{t('units.mm')}</InputAdornment>,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="spool_weight"
                label={t('dialog.spoolWeight')}
                type="number"
                value={formData.spool_weight}
                onChange={handleInputChange}
                fullWidth
                required
                InputProps={{
                  endAdornment: <InputAdornment position="end">{t('units.g')}</InputAdornment>,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="spool_price"
                label={t('dialog.spoolPrice')}
                type="number"
                value={formData.spool_price}
                onChange={handleInputChange}
                fullWidth
                required
                InputProps={{
                  startAdornment: <InputAdornment position="start">{settings.currency_symbol}</InputAdornment>,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="density"
                label={t('dialog.density')}
                type="number"
                value={formData.density}
                onChange={handleInputChange}
                fullWidth
                InputProps={{
                  endAdornment: <InputAdornment position="end">{t('units.gPerCm3')}</InputAdornment>,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="price_per_kg"
                label={t('dialog.pricePerKg')}
                type="number"
                value={formData.price_per_kg}
                onChange={handleInputChange}
                fullWidth
                required
                InputProps={{
                  startAdornment: <InputAdornment position="start">{settings.currency_symbol}</InputAdornment>,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="link"
                label={t('dialog.link')}
                value={formData.link}
                onChange={handleInputChange}
                fullWidth
                placeholder={t('dialog.linkPlaceholder')}
              />
            </Grid>
            {currentFilament && (
              <Grid item xs={12} sm={6}>
                <TextField
                  label={t('dialog.spoolmanSynced')}
                  value={currentFilament.spoolman_synced ? t('dialog.yes') : t('dialog.no')}
                  InputProps={{
                    readOnly: true,
                  }}
                  fullWidth
                  disabled
                />
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions sx={{ display: 'flex', justifyContent: 'space-between' }}>
          <Box>
            {currentFilament && (
              <>
                <Button
                  onClick={() => {
                    handleCloseDialog();
                    handleDeleteClick(currentFilament);
                  }}
                  color="error"
                  sx={{ mr: 1 }}
                >
                  {t('dialog.delete')}
                </Button>
                <Button
                  onClick={() => {
                    handleCloseDialog();
                    handleToggleArchive(currentFilament);
                  }}
                  color="secondary"
                >
                  {currentFilament.status === 'Active' ? t('dialog.archive') : t('dialog.unarchive')}
                </Button>
              </>
            )}
          </Box>
          <Box>
            <Button onClick={handleCloseDialog} sx={{ mr: 1 }}>{t('dialog.cancel')}</Button>
            <Button onClick={handleSubmit} variant="contained">{t('dialog.save')}</Button>
          </Box>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteDialogOpen} onClose={handleCloseDeleteDialog}>
        <DialogTitle>{t('deleteDialog.title')}</DialogTitle>
        <DialogContent>
          <Typography>{t('deleteDialog.message')}</Typography>
          {currentFilament && (
            <Typography variant="body2" sx={{ mt: 1, fontStyle: 'italic' }}>
              {t('deleteDialog.note', { name: currentFilament.name })}
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDeleteDialog}>{t('deleteDialog.cancel')}</Button>
          <Button onClick={handleDeleteFilament} color="error" variant="contained">
            {t('deleteDialog.delete')}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Filter Popover */}
      <Popover
        open={Boolean(filterAnchorEl)}
        anchorEl={filterAnchorEl}
        onClose={handleFilterClose}
        anchorOrigin={{
          vertical: 'bottom',
          horizontal: 'left',
        }}
      >
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1, minWidth: 200 }}>
          <TextField
            label={t('filter.label', { column: columnLabels[currentFilterColumn] || currentFilterColumn })}
            value={filterConfig[currentFilterColumn] || ''}
            onChange={handleFilterChange}
            variant="outlined"
            size="small"
            autoFocus
          />
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
            <Button size="small" onClick={handleFilterClear} color="error">
              {t('filter.clear')}
            </Button>
            <Button size="small" onClick={handleFilterClose} variant="contained">
              {t('filter.apply')}
            </Button>
          </Box>
        </Box>
      </Popover>

      {/* Spoolman Warning Dialog */}
      <Dialog
        open={spoolmanWarningDialogOpen}
        onClose={handleCloseSpoolmanWarningDialog}
      >
        <DialogTitle>{t('spoolmanWarning.title')}</DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            {t('spoolmanWarning.message')}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseSpoolmanWarningDialog}>{t('spoolmanWarning.cancel')}</Button>
          <Button onClick={saveFilament} color="warning" variant="contained">{t('spoolmanWarning.confirm')}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default FilamentPage;
