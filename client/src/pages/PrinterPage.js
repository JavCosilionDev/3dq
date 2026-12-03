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

function PrinterPage() {
  const { t } = useTranslation('printers');
  const [printers, setPrinters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [currentPrinter, setCurrentPrinter] = useState(null);
  const [tabValue, setTabValue] = useState(0);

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
    material_diameter: 1.75,
    price: 0,
    depreciation_time: 0,
    service_cost: 0,
    power_usage: 0,
    depreciation_per_hour: 0,
    status: 'Active'
  });

  // Fetch printers from API
  useEffect(() => {
    const fetchPrinters = async () => {
      try {
        const response = await fetch('/api/printers');
        if (!response.ok) {
          throw new Error(t('errors.fetch'));
        }
        const data = await response.json();
        setPrinters(data);
        setLoading(false);
      } catch (error) {
        console.error('Error fetching printers:', error);
        setError(error.message);
        setLoading(false);
      }
    };

    fetchPrinters();
  }, []);

  // Handle tab change
  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  // Open dialog to add new printer
  const handleAddPrinter = () => {
    setCurrentPrinter(null);
    setFormData({
      name: '',
      material_diameter: 1.75,
      price: 0,
      depreciation_time: 0,
      service_cost: 0,
      power_usage: 0,
      depreciation_per_hour: 0,
      status: 'Active'
    });
    setDialogOpen(true);
  };

  // Open dialog to edit printer
  const handleEditPrinter = (printer) => {
    setCurrentPrinter(printer);
    setFormData({
      name: printer.name,
      material_diameter: printer.material_diameter,
      price: printer.price,
      depreciation_time: printer.depreciation_time,
      service_cost: printer.service_cost,
      power_usage: printer.power_usage,
      depreciation_per_hour: printer.depreciation_per_hour,
      status: printer.status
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

    // Auto-calculate depreciation per hour
    if (name === 'price' || name === 'depreciation_time' || name === 'service_cost') {
      const price = name === 'price' ? parseFloat(value) || 0 : parseFloat(formData.price) || 0;
      const depreciationTime = name === 'depreciation_time' ? parseFloat(value) || 0 : parseFloat(formData.depreciation_time) || 0;
      const serviceCost = name === 'service_cost' ? parseFloat(value) || 0 : parseFloat(formData.service_cost) || 0;

      if (depreciationTime > 0) {
        const depreciationPerHour = (price + serviceCost) / depreciationTime;
        setFormData(prev => ({ ...prev, depreciation_per_hour: depreciationPerHour.toFixed(2) }));
      }
    }
  };

  // Handle form submission
  const handleSubmit = async () => {
    try {
      const url = currentPrinter
        ? `/api/printers/${currentPrinter.id}`
        : '/api/printers';

      const method = currentPrinter ? 'PUT' : 'POST';

      const { depreciation_per_hour, ...payload } = formData;

      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(t(currentPrinter ? 'errors.update' : 'errors.create'));
      }

      const data = await response.json();

      if (currentPrinter) {
        // Update printer in list
        setPrinters(printers.map(p => p.id === data.id ? data : p));
      } else {
        // Add new printer to list
        setPrinters([data, ...printers]);
      }

      handleCloseDialog();
    } catch (error) {
      console.error('Error saving printer:', error);
      setError(error.message);
    }
  };

  // Open delete confirmation dialog
  const handleDeleteClick = (printer) => {
    setCurrentPrinter(printer);
    setDeleteDialogOpen(true);
  };

  // Close delete confirmation dialog
  const handleCloseDeleteDialog = () => {
    setDeleteDialogOpen(false);
    setCurrentPrinter(null);
  };

  // Handle printer deletion
  const handleDeletePrinter = async () => {
    if (!currentPrinter) return;

    try {
      const response = await fetch(`/api/printers/${currentPrinter.id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || t('errors.delete'));
      }

      // Remove deleted printer from the list
      setPrinters(printers.filter(p => p.id !== currentPrinter.id));
      handleCloseDeleteDialog();
    } catch (error) {
      console.error('Error deleting printer:', error);
      setError(error.message);
      handleCloseDeleteDialog();
    }
  };

  // Handle printer archive/unarchive
  const handleToggleArchive = async (printer) => {
    try {
      const response = await fetch(`/api/printers/${printer.id}/toggle-status`, {
        method: 'PATCH',
      });

      if (!response.ok) {
        throw new Error(t('errors.toggleStatus'));
      }

      const updatedPrinter = await response.json();

      // Update printer in list
      setPrinters(printers.map(p => p.id === updatedPrinter.id ? updatedPrinter : p));
    } catch (error) {
      console.error('Error updating printer status:', error);
      setError(error.message);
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
        if (['price', 'depreciation_time', 'service_cost', 'power_usage', 'depreciation_per_hour', 'material_diameter'].includes(sortConfig.key)) {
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

  // Filter printers based on active tab and filter config
  const filteredPrinters = printers.filter(printer => {
    // First filter by tab (active/archived)
    if (tabValue === 0 && printer.status !== 'Active') return false;
    if (tabValue === 1 && printer.status !== 'Archived') return false;

    // Then apply column filters
    return Object.entries(filterConfig).every(([key, value]) => {
      if (!value) return true;

      const itemValue = String(printer[key]).toLowerCase();
      return itemValue.includes(value.toLowerCase());
    });
  });

  // Apply sorting to filtered data
  const sortedPrinters = sortedData(filteredPrinters);

  // Map API column keys to translated table header labels
  const columnLabels = {
    name: t('table.name'),
    material_diameter: t('table.materialDiameter'),
    price: t('table.price'),
    depreciation_time: t('table.depreciationTime'),
    service_cost: t('table.serviceCost'),
    power_usage: t('table.powerUsage'),
    depreciation_per_hour: t('table.depreciationPerHour')
  };

  return (
    <Box>
      <Box sx={{ mb: 4, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" component="h1">
          {t('title')}
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleAddPrinter}
        >
          {t('addPrinter')}
        </Button>
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 2 }}>
        <Tabs value={tabValue} onChange={handleTabChange}>
          <Tab label={t('tabs.active')} />
          <Tab label={t('tabs.archived')} />
        </Tabs>
      </Box>

      {sortedPrinters.length === 0 ? (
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
                  onClick={handleAddPrinter}
                >
                  {t('addPrinter')}
                </Button>
              </Box>
            )}
          </CardContent>
        </Card>
      ) : (
        <TableContainer component={Paper} sx={{ backgroundColor: 'background.paper', overflowX: 'auto' }}>
          <Table sx={{ minWidth: 650 }}>
            <TableHead>
              <TableRow>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Box sx={{ cursor: 'pointer' }} onClick={() => requestSort('name')}>
                      {t('table.name')}
                      {sortConfig.key === 'name' && (
                        sortConfig.direction === 'asc' ? <ArrowUpIcon fontSize="small" /> : <ArrowDownIcon fontSize="small" />
                      )}
                    </Box>
                    <IconButton size="small" onClick={(e) => handleFilterClick(e, 'name')}>
                      <FilterIcon fontSize="small" color={filterConfig.name ? 'primary' : 'inherit'} />
                    </IconButton>
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Box sx={{ cursor: 'pointer' }} onClick={() => requestSort('material_diameter')}>
                      {t('table.materialDiameter')}
                      {sortConfig.key === 'material_diameter' && (
                        sortConfig.direction === 'asc' ? <ArrowUpIcon fontSize="small" /> : <ArrowDownIcon fontSize="small" />
                      )}
                    </Box>
                    <IconButton size="small" onClick={(e) => handleFilterClick(e, 'material_diameter')}>
                      <FilterIcon fontSize="small" color={filterConfig.material_diameter ? 'primary' : 'inherit'} />
                    </IconButton>
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Box sx={{ cursor: 'pointer' }} onClick={() => requestSort('price')}>
                      {t('table.price')}
                      {sortConfig.key === 'price' && (
                        sortConfig.direction === 'asc' ? <ArrowUpIcon fontSize="small" /> : <ArrowDownIcon fontSize="small" />
                      )}
                    </Box>
                    <IconButton size="small" onClick={(e) => handleFilterClick(e, 'price')}>
                      <FilterIcon fontSize="small" color={filterConfig.price ? 'primary' : 'inherit'} />
                    </IconButton>
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Box sx={{ cursor: 'pointer' }} onClick={() => requestSort('depreciation_time')}>
                      {t('table.depreciationTime')}
                      {sortConfig.key === 'depreciation_time' && (
                        sortConfig.direction === 'asc' ? <ArrowUpIcon fontSize="small" /> : <ArrowDownIcon fontSize="small" />
                      )}
                    </Box>
                    <IconButton size="small" onClick={(e) => handleFilterClick(e, 'depreciation_time')}>
                      <FilterIcon fontSize="small" color={filterConfig.depreciation_time ? 'primary' : 'inherit'} />
                    </IconButton>
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Box sx={{ cursor: 'pointer' }} onClick={() => requestSort('service_cost')}>
                      {t('table.serviceCost')}
                      {sortConfig.key === 'service_cost' && (
                        sortConfig.direction === 'asc' ? <ArrowUpIcon fontSize="small" /> : <ArrowDownIcon fontSize="small" />
                      )}
                    </Box>
                    <IconButton size="small" onClick={(e) => handleFilterClick(e, 'service_cost')}>
                      <FilterIcon fontSize="small" color={filterConfig.service_cost ? 'primary' : 'inherit'} />
                    </IconButton>
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Box sx={{ cursor: 'pointer' }} onClick={() => requestSort('power_usage')}>
                      {t('table.powerUsage')}
                      {sortConfig.key === 'power_usage' && (
                        sortConfig.direction === 'asc' ? <ArrowUpIcon fontSize="small" /> : <ArrowDownIcon fontSize="small" />
                      )}
                    </Box>
                    <IconButton size="small" onClick={(e) => handleFilterClick(e, 'power_usage')}>
                      <FilterIcon fontSize="small" color={filterConfig.power_usage ? 'primary' : 'inherit'} />
                    </IconButton>
                  </Box>
                </TableCell>
                <TableCell>
                  <Box sx={{ display: 'flex', alignItems: 'center' }}>
                    <Box sx={{ cursor: 'pointer' }} onClick={() => requestSort('depreciation_per_hour')}>
                      {t('table.depreciationPerHour')}
                      {sortConfig.key === 'depreciation_per_hour' && (
                        sortConfig.direction === 'asc' ? <ArrowUpIcon fontSize="small" /> : <ArrowDownIcon fontSize="small" />
                      )}
                    </Box>
                    <IconButton size="small" onClick={(e) => handleFilterClick(e, 'depreciation_per_hour')}>
                      <FilterIcon fontSize="small" color={filterConfig.depreciation_per_hour ? 'primary' : 'inherit'} />
                    </IconButton>
                  </Box>
                </TableCell>
                <TableCell align="center">{t('table.actions')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sortedPrinters.map((printer) => (
                <TableRow key={printer.id}>
                  <TableCell sx={{ maxWidth: { xs: '80px', sm: '200px' }, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {printer.name}
                  </TableCell>
                  <TableCell>{t('values.millimeters', { value: printer.material_diameter })}</TableCell>
                  <TableCell>{settings.currency_symbol}{Number(printer.price).toFixed(2)}</TableCell>
                  <TableCell>{t('values.hours', { value: printer.depreciation_time })}</TableCell>
                  <TableCell>{settings.currency_symbol}{Number(printer.service_cost).toFixed(2)}</TableCell>
                  <TableCell>{t('values.watts', { value: printer.power_usage })}</TableCell>
                  <TableCell>{settings.currency_symbol}{Number(printer.depreciation_per_hour).toFixed(2)}</TableCell>
                  <TableCell align="center" sx={{ whiteSpace: 'nowrap' }}>
                    <IconButton
                      color="primary"
                      size="small"
                      onClick={() => handleEditPrinter(printer)}
                      title={t('actions.edit')}
                    >
                      <EditIcon />
                    </IconButton>
                    <IconButton
                      color="primary"
                      size="small"
                      onClick={() => handleToggleArchive(printer)}
                      title={printer.status === 'Active' ? t('actions.archive') : t('actions.unarchive')}
                    >
                      {printer.status === 'Active' ? <ArchiveIcon /> : <UnarchiveIcon />}
                    </IconButton>
                    <IconButton
                      color="error"
                      size="small"
                      onClick={() => handleDeleteClick(printer)}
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

      {/* Add/Edit Printer Dialog */}
      <Dialog open={dialogOpen} onClose={handleCloseDialog} maxWidth="md" fullWidth>
        <DialogTitle>{currentPrinter ? t('dialog.editTitle') : t('dialog.addTitle')}</DialogTitle>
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
                name="material_diameter"
                label={t('dialog.materialDiameter')}
                type="number"
                value={formData.material_diameter}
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
                name="price"
                label={t('dialog.price')}
                type="number"
                value={formData.price}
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
                name="depreciation_time"
                label={t('dialog.depreciationTime')}
                type="number"
                value={formData.depreciation_time}
                onChange={handleInputChange}
                fullWidth
                required
                InputProps={{
                  endAdornment: <InputAdornment position="end">{t('units.hours')}</InputAdornment>,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="service_cost"
                label={t('dialog.serviceCost')}
                type="number"
                value={formData.service_cost}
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
                name="power_usage"
                label={t('dialog.powerUsage')}
                type="number"
                value={formData.power_usage}
                onChange={handleInputChange}
                fullWidth
                required
                InputProps={{
                  endAdornment: <InputAdornment position="end">{t('units.watts')}</InputAdornment>,
                }}
                helperText={t('dialog.powerUsageHelper')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="depreciation_per_hour"
                label={t('dialog.depreciationPerHour')}
                type="number"
                value={formData.depreciation_per_hour}
                onChange={handleInputChange}
                fullWidth
                required
                disabled
                helperText={t('dialog.depreciationPerHourHelper')}
                InputProps={{
                  startAdornment: <InputAdornment position="start">{settings.currency_symbol}</InputAdornment>,
                }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>{t('dialog.cancel')}</Button>
          <Button onClick={handleSubmit} variant="contained">{t('dialog.save')}</Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={handleCloseDeleteDialog}
      >
        <DialogTitle>{t('deleteDialog.title')}</DialogTitle>
        <DialogContent>
          <Typography>
            {t('deleteDialog.message', { name: currentPrinter?.name })}
          </Typography>
          <Typography sx={{ mt: 2, color: 'warning.main' }}>
            {t('deleteDialog.note')}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDeleteDialog}>{t('deleteDialog.cancel')}</Button>
          <Button onClick={handleDeletePrinter} color="error">{t('deleteDialog.delete')}</Button>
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
    </Box>
  );
}

export default PrinterPage;
