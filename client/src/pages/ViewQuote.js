import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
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
  Divider,
  Grid,
  IconButton,
  Menu,
  MenuItem,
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
  AddPhotoAlternate as AddPhotoAlternateIcon,
  ArrowBack as ArrowBackIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  Edit as EditIcon,
  FileCopy as FileCopyIcon,
  Image as ImageIcon,
  MoreVert as MoreVertIcon,
  PictureAsPdf as PictureAsPdfIcon,
  PointOfSale as PointOfSaleIcon,
  Star as StarIcon,
  StarBorder as StarBorderIcon
} from '@mui/icons-material';
import SettingsContext from '../context/SettingsContext';

function money(value, symbol = '$') {
  return `${symbol}${(Number(value) || 0).toFixed(2)}`;
}

function formatDate(value) {
  if (!value) return '';
  const [year, month, day] = String(value).split('-');
  return `${day}/${month}/${year}`;
}

function formatPrintTime(totalMinutes) {
  if (!totalMinutes) return '0m';
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;
  return [
    days > 0 ? `${days}d` : null,
    hours > 0 ? `${hours}h` : null,
    minutes > 0 ? `${minutes}m` : null,
  ].filter(Boolean).join(' ') || '0m';
}

function imageSrc(quoteId, image) {
  if (!image || !image.id) return '';
  return `/api/quotes/${quoteId}/images/${image.id}/file?v=${(image.sha256 || '').slice(0, 10)}`;
}

function ViewQuote() {
  const { t } = useTranslation('quoteView');
  const { id } = useParams();
  const navigate = useNavigate();
  const { settings } = React.useContext(SettingsContext);
  const currency = settings.currency_symbol || '$';

  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [duplicating, setDuplicating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [generatingPdf, setGeneratingPdf] = useState(false);
  const [generatingPng, setGeneratingPng] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageToDelete, setImageToDelete] = useState(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const fileInputRef = useRef(null);
  const [saleDialogOpen, setSaleDialogOpen] = useState(false);
  const [savingSale, setSavingSale] = useState(false);
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [saleForm, setSaleForm] = useState({
    sale_date: new Date().toISOString().slice(0, 10),
    amount: '',
    payment_method: 'Transferencia',
    bank_reference: '',
    iva_amount: '',
    notes: ''
  });

  const paymentLabel = (value) => {
    const keys = {
      Transferencia: 'transfer',
      Efectivo: 'cash',
      Tarjeta: 'card',
      Otro: 'other'
    };
    return keys[value] ? t(`saleDialog.paymentMethods.${keys[value]}`) : (value || '-');
  };

  const loadQuote = async () => {
    const response = await fetch(`/api/quotes/${id}`);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || t('errors.load'));
    }

    setQuote(data);
    return data;
  };

  useEffect(() => {
    loadQuote()
      .catch((loadError) => setError(loadError.message))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleDuplicateQuote = async () => {
    setDuplicating(true);
    setMenuAnchor(null);
    try {
      const response = await fetch(`/api/quotes/${id}/duplicate`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('errors.duplicate'));
      navigate(`/quote/${data.id}`);
    } catch (duplicateError) {
      setActionError(duplicateError.message);
    } finally {
      setDuplicating(false);
    }
  };

  const handleDeleteQuote = async () => {
    setDeleting(true);
    try {
      const response = await fetch(`/api/quotes/${id}`, { method: 'DELETE' });
      if (!response.ok) throw new Error(t('errors.delete'));
      navigate('/quotes');
    } catch (deleteError) {
      setActionError(deleteError.message);
      setDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  const generatePdf = async (download = false) => {
    setGeneratingPdf(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/quotes/${id}/pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('errors.pdf'));
      window.open(download ? `${data.url}?download=1` : data.url, '_blank');
    } catch (pdfError) {
      setActionError(pdfError.message);
    } finally {
      setGeneratingPdf(false);
    }
  };

  const generatePng = async () => {
    setGeneratingPng(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/quotes/${id}/png`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('errors.png'));
      window.open(`${data.url}?download=1`, '_blank');
    } catch (pngError) {
      setActionError(pngError.message);
    } finally {
      setGeneratingPng(false);
    }
  };

  const refreshImages = async () => {
    const response = await fetch(`/api/quotes/${id}/images`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || t('errors.loadImages'));
    setQuote((current) => (current ? { ...current, images: data.images || [] } : current));
  };

  const handleImageUpload = (file) => {
    if (!file) return;

    if (file.size > 12 * 1024 * 1024) {
      setActionError(t('errors.imageTooLarge'));
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      setUploadingImage(true);
      setActionError(null);

      try {
        const response = await fetch(`/api/quotes/${id}/images`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            filename: file.name,
            mime_type: file.type || 'image/png',
            data: reader.result
          })
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || t('errors.uploadImage'));
        await refreshImages();
      } catch (uploadError) {
        setActionError(uploadError.message);
      } finally {
        setUploadingImage(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };

    reader.readAsDataURL(file);
  };

  const markPrimaryImage = async (image) => {
    setActionError(null);

    try {
      const response = await fetch(`/api/quotes/${id}/images/${image.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_primary: !image.is_primary })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('errors.updateImage'));
      await refreshImages();
    } catch (imageError) {
      setActionError(imageError.message);
    }
  };

  const requestRemoveImage = (imageId) => {
    setImageToDelete(imageId);
  };

  const confirmRemoveImage = async () => {
    const imageId = imageToDelete;
    if (!imageId) return;

    setImageToDelete(null);
    setActionError(null);

    try {
      const response = await fetch(`/api/quotes/${id}/images/${imageId}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('errors.deleteImage'));
      await refreshImages();
    } catch (imageError) {
      setActionError(imageError.message);
    }
  };

  const openSaleDialog = () => {
    const total = Number(quote?.total_cost) || 0;
    const sold = (quote?.sales || []).reduce((sum, sale) => sum + Number(sale.amount || 0), 0);
    const remaining = Math.max(0, total - sold);

    setSaleForm({
      sale_date: new Date().toISOString().slice(0, 10),
      amount: Number(remaining || total).toFixed(2),
      payment_method: 'Transferencia',
      bank_reference: '',
      iva_amount: '',
      notes: ''
    });
    setSaleDialogOpen(true);
  };

  const updateSaleField = (field, value) => {
    if (field === 'payment_method' && value !== 'Transferencia') {
      setSaleForm((current) => ({ ...current, payment_method: value, bank_reference: '' }));
      return;
    }

    setSaleForm((current) => ({ ...current, [field]: value }));
  };

  const handleSaveSale = async () => {
    setSavingSale(true);
    setActionError(null);
    try {
      const response = await fetch(`/api/quotes/${id}/sales`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...saleForm,
          iva_amount: saleForm.iva_amount === '' ? undefined : Number(saleForm.iva_amount)
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('errors.sale'));
      await loadQuote();
      setSaleDialogOpen(false);
    } catch (saleError) {
      setActionError(saleError.message);
    } finally {
      setSavingSale(false);
    }
  };

  const handleDeleteSale = async (sale) => {
    if (!window.confirm(t('sales.confirmDelete', {
      date: formatDate(sale.sale_date),
      amount: money(sale.amount, currency)
    }))) {
      return;
    }

    setActionError(null);
    try {
      const response = await fetch(`/api/sales/${sale.id}`, { method: 'DELETE' });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || t('errors.deleteSale'));
      await loadQuote();
    } catch (saleError) {
      setActionError(saleError.message);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return <Alert severity="error">{error}</Alert>;
  }

  if (!quote) {
    return <Alert severity="warning">{t('errors.notFound')}</Alert>;
  }

  const quantity = Number(quote.quantity) || 1;
  const filaments = quote.filaments || [];
  const hardware = quote.hardware || [];
  const sales = quote.sales || [];
  const images = quote.images || [];
  const documentData = quote.document || null;
  const isMerged = Boolean(
    (quote.source_quotes && quote.source_quotes.length > 1)
    || (documentData?.items || []).some((item) => item.tipo === 'producto')
  );
  const hasBreakdown = Boolean(filaments.length || hardware.length || quote.print_setup || quote.labour);
  const primaryImages = images.filter((image) => image.is_primary);
  const galleryImages = primaryImages.length > 0 ? primaryImages : images.slice(0, 1);

  const filamentTotal = filaments.reduce((sum, item) => sum + Number(item.total_cost || 0), 0);
  const hardwareTotal = hardware.reduce((sum, item) => sum + Number(item.total_cost || 0), 0);
  const powerCost = Number(quote.print_setup?.power_cost || 0);
  const depreciationCost = Number(quote.print_setup?.depreciation_cost || 0);
  const labourCost = Number(quote.labour?.total_cost || 0);
  const productionCost = (filamentTotal + hardwareTotal + powerCost + depreciationCost + labourCost) * quantity;
  const total = Number(quote.total_cost) || 0;
  const soldTotal = sales.reduce((sum, sale) => sum + Number(sale.amount || 0), 0);
  const ivaTotal = sales.reduce((sum, sale) => sum + Number(sale.iva_amount || 0), 0);
  const netTotal = sales.reduce((sum, sale) => sum + Number(sale.subtotal || 0), 0);
  const balance = total - soldTotal;
  const taxRate = Number(documentData?.iva_pct ?? settings.tax_rate) || 0;
  const estimatedIva = quotedIva(total, taxRate);
  const soldCount = sales.length;
  const statusCode = quote.status || (soldCount > 0 ? 'sold' : 'quoted');
  const statusLabel = statusCode === 'cancelled'
    ? t('status.cancelled')
    : statusCode === 'sold' || soldCount > 0
      ? t('status.sold', { count: soldCount || 1 })
      : t('status.quoted');
  const statusColor = statusCode === 'cancelled' ? 'default' : (soldCount > 0 || statusCode === 'sold') ? 'success' : 'primary';
  const documentProducts = (documentData?.items || []).filter((item) => item.tipo === 'producto');
  const totalFilamentGrams = filaments.reduce((sum, item) => sum + Number(item.grams_used || 0), 0);
  const totalPurgeGrams = filaments.reduce((sum, item) => sum + Number(item.purge_grams || 0), 0);

  return (
    <Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, flexWrap: 'wrap' }}>
        <IconButton component={Link} to="/quotes" aria-label={t('actions.backToQuotes')}>
          <ArrowBackIcon />
        </IconButton>
        <Typography variant="h4" component="h1" sx={{ flexGrow: 1, minWidth: 220 }}>
          {quote.title}
        </Typography>
        <Chip size="small" label={statusLabel} color={statusColor} />
      </Box>

      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', mb: 3 }}>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            variant="contained"
            component={Link}
            to={`/quote/edit/${id}`}
            startIcon={<EditIcon />}
          >
            {t('actions.editQuote')}
          </Button>
          <Button variant="outlined" onClick={() => generatePdf(false)} startIcon={<PictureAsPdfIcon />} disabled={generatingPdf}>
            {generatingPdf ? t('actions.generating') : t('actions.viewPdf')}
          </Button>
          <Button variant="outlined" onClick={() => generatePdf(true)} startIcon={<DownloadIcon />} disabled={generatingPdf}>
            {t('actions.downloadPdf')}
          </Button>
          <Button variant="outlined" onClick={generatePng} startIcon={<ImageIcon />} disabled={generatingPng}>
            {generatingPng ? t('actions.generating') : t('actions.downloadPng')}
          </Button>
        </Box>
        <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', ml: 'auto' }}>
          <Button variant="contained" color="success" onClick={openSaleDialog} startIcon={<PointOfSaleIcon />}>
            {t('actions.registerSale')}
          </Button>
          <IconButton
            aria-label={t('actions.moreActions')}
            onClick={(event) => setMenuAnchor(event.currentTarget)}
          >
            <MoreVertIcon />
          </IconButton>
        </Box>
        <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={() => setMenuAnchor(null)}>
          <MenuItem onClick={handleDuplicateQuote} disabled={duplicating}>
            <FileCopyIcon fontSize="small" sx={{ mr: 1 }} />
            {duplicating ? t('actions.duplicating') : t('actions.duplicateQuote')}
          </MenuItem>
          <MenuItem
            onClick={() => {
              setMenuAnchor(null);
              setDeleteDialogOpen(true);
            }}
            sx={{ color: 'error.main' }}
          >
            <DeleteIcon fontSize="small" sx={{ mr: 1 }} />
            {t('actions.deleteQuote')}
          </MenuItem>
        </Menu>
      </Box>

      {actionError && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2.5, height: '100%' }}>
            <Typography variant="body2" color="text.secondary">{t('summary.totalQuoted')}</Typography>
            <Typography variant="h5" fontWeight="bold">{money(total, currency)}</Typography>
            <Typography variant="caption" color="text.secondary">{quote.quote_number}</Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2.5, height: '100%' }}>
            <Typography variant="body2" color="text.secondary">{t('summary.sold')}</Typography>
            <Typography variant="h5" fontWeight="bold">{money(soldTotal, currency)}</Typography>
            <Typography variant="caption" color="text.secondary">
              {t('summary.salesCount', { count: soldCount })}
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2.5, height: '100%' }}>
            <Typography variant="body2" color="text.secondary">{t('summary.salesIva')}</Typography>
            <Typography variant="h5" fontWeight="bold">{money(ivaTotal, currency)}</Typography>
            <Typography variant="caption" color="text.secondary">
              {sales.length > 0
                ? t('summary.net', { value: money(netTotal, currency) })
                : t('summary.estimated', { value: money(estimatedIva, currency) })}
            </Typography>
          </Paper>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Paper sx={{ p: 2.5, height: '100%' }}>
            <Typography variant="body2" color="text.secondary">{t('summary.balance')}</Typography>
            <Typography variant="h5" fontWeight="bold" color={balance > 0 ? 'warning.main' : 'success.main'}>
              {money(balance, currency)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {balance > 0 ? t('summary.pendingCollection') : t('summary.collected')}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} lg={8}>
          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>{t('customer.title')}</Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="caption" color="text.secondary">{t('customer.customer')}</Typography>
                <Typography>{quote.customer_name}</Typography>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="caption" color="text.secondary">{t('customer.date')}</Typography>
                <Typography>{formatDate(quote.date)}</Typography>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="caption" color="text.secondary">{t('customer.quantity')}</Typography>
                <Typography>{quantity}</Typography>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <Typography variant="caption" color="text.secondary">{t('customer.sales')}</Typography>
                <Typography>{soldCount}</Typography>
              </Grid>
              {quote.description && (
                <Grid item xs={12}>
                  <Typography variant="caption" color="text.secondary">{t('customer.description')}</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{quote.description}</Typography>
                </Grid>
              )}
              {quote.notes && (
                <Grid item xs={12}>
                  <Typography variant="caption" color="text.secondary">{t('customer.notes')}</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap' }}>{quote.notes}</Typography>
                </Grid>
              )}
            </Grid>
          </Paper>

          {isMerged && (
            <Paper sx={{ p: 3, mb: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>{t('documentProducts.title')}</Typography>
              {documentProducts.length > 0 ? (
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>{t('documentProducts.product')}</TableCell>
                      <TableCell align="right">{t('documentProducts.price')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {documentProducts.map((item, index) => (
                      <TableRow key={`${item.texto}-${index}`}>
                        <TableCell>
                          <Typography variant="body2" fontWeight="medium">{item.texto}</Typography>
                          {(item.detalle || []).map((line) => (
                            <Typography key={line} variant="caption" color="text.secondary" display="block">
                              {line}
                            </Typography>
                          ))}
                        </TableCell>
                        <TableCell align="right">{money(item.precio, currency)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <Typography variant="body2" color="text.secondary">
                  {t('documentProducts.mergedHint')}
                </Typography>
              )}
              {(quote.source_quotes || []).length > 0 && (
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>
                    {t('documentProducts.sourceQuotes')}
                  </Typography>
                  {quote.source_quotes.map((source) => (
                    <Chip
                      key={source.id}
                      size="small"
                      label={source.quote_number}
                      component={Link}
                      to={`/quote/${source.id}`}
                      clickable
                    />
                  ))}
                </Box>
              )}
            </Paper>
          )}

          {hasBreakdown && (
            <Paper sx={{ p: 3, mb: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>{t('materials.title')}</Typography>
              <Grid container spacing={2} sx={{ mb: 2 }}>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">{t('materials.productionCost')}</Typography>
                  <Typography fontWeight="bold">{money(productionCost, currency)}</Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">{t('materials.filament')}</Typography>
                  <Typography fontWeight="bold">{totalFilamentGrams.toFixed(2)} g</Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">{t('materials.purge')}</Typography>
                  <Typography fontWeight="bold">{totalPurgeGrams.toFixed(2)} g</Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">{t('materials.margin')}</Typography>
                  <Typography fontWeight="bold">{Number(quote.markup_percent || 0)}%</Typography>
                </Grid>
              </Grid>

              {filaments.length > 0 && (
                <TableContainer sx={{ mb: 2 }}>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>{t('materials.materialColor')}</TableCell>
                        <TableCell align="right">{t('materials.used')}</TableCell>
                        <TableCell align="right">{t('materials.purge')}</TableCell>
                        <TableCell align="right">{t('materials.cost')}</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filaments.map((filament) => (
                        <TableRow key={filament.id}>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Box
                                sx={{
                                  width: 12,
                                  height: 12,
                                  borderRadius: '50%',
                                  backgroundColor: filament.color_hex || '#95BCFC',
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  flex: '0 0 auto'
                                }}
                              />
                              <span>
                                {filament.material || filament.filament_name}
                                {filament.color_name ? ` · ${filament.color_name}` : ''}
                              </span>
                            </Box>
                          </TableCell>
                          <TableCell align="right">{Number(filament.grams_used || 0).toFixed(2)} g</TableCell>
                          <TableCell align="right">{Number(filament.purge_grams || 0).toFixed(2)} g</TableCell>
                          <TableCell align="right">{money(filament.total_cost, currency)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}

              {quote.print_setup && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('materials.printSetup', {
                    printer: quote.print_setup.printer_name,
                    time: formatPrintTime(quote.print_setup.print_time),
                    energy: money(powerCost, currency),
                    depreciation: money(depreciationCost, currency)
                  })}
                </Typography>
              )}

              {hardware.length > 0 && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                  {t('materials.hardware', {
                    items: hardware.map((item) => `${item.hardware_name} ×${item.quantity}`).join(', ')
                  })}
                </Typography>
              )}

            </Paper>
          )}

          {quote.totals && (
            <Paper sx={{ p: 3, mb: 3 }}>
              <Typography variant="h6" sx={{ mb: 2 }}>{t('calculatedTotals.title')}</Typography>
              <Grid container spacing={2}>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">{t('calculatedTotals.subtotal')}</Typography>
                  <Typography fontWeight="bold">{money(quote.totals.subtotal / 100, currency)}</Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">{t('calculatedTotals.discount')}</Typography>
                  <Typography fontWeight="bold">{money(quote.totals.discount / 100, currency)}</Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">{t('calculatedTotals.tax')}</Typography>
                  <Typography fontWeight="bold">{money(quote.totals.tax / 100, currency)}</Typography>
                </Grid>
                <Grid item xs={6} sm={3}>
                  <Typography variant="caption" color="text.secondary">{t('calculatedTotals.total')}</Typography>
                  <Typography fontWeight="bold" color="primary">{money(quote.totals.total / 100, currency)}</Typography>
                </Grid>
              </Grid>
            </Paper>
          )}

          <Paper sx={{ p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2, gap: 1, flexWrap: 'wrap' }}>
              <Typography variant="h6">{t('sales.title')}</Typography>
              <Button size="small" startIcon={<AddIcon />} onClick={openSaleDialog}>{t('actions.registerSale')}</Button>
            </Box>
            {sales.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                {t('sales.empty')}
              </Typography>
            ) : (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>{t('sales.date')}</TableCell>
                      <TableCell>{t('sales.paymentMethod')}</TableCell>
                      <TableCell>{t('sales.bankReference')}</TableCell>
                      <TableCell align="right">{t('sales.subtotal')}</TableCell>
                      <TableCell align="right">{t('sales.iva')}</TableCell>
                      <TableCell align="right">{t('sales.total')}</TableCell>
                      <TableCell align="right">{t('sales.remove')}</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {sales.map((sale) => (
                      <TableRow key={sale.id}>
                        <TableCell>{formatDate(sale.sale_date)}</TableCell>
                        <TableCell>{paymentLabel(sale.payment_method)}</TableCell>
                        <TableCell>{sale.bank_reference || '-'}</TableCell>
                        <TableCell align="right">{money(sale.subtotal, currency)}</TableCell>
                        <TableCell align="right">{money(sale.iva_amount, currency)}</TableCell>
                        <TableCell align="right"><strong>{money(sale.amount, currency)}</strong></TableCell>
                        <TableCell align="right">
                          <IconButton size="small" color="error" onClick={() => handleDeleteSale(sale)} aria-label={t('sales.deleteSale')}>
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        </TableCell>
                      </TableRow>
                    ))}
                    <TableRow>
                      <TableCell colSpan={3} align="right"><strong>{t('sales.total')}</strong></TableCell>
                      <TableCell align="right"><strong>{money(netTotal, currency)}</strong></TableCell>
                      <TableCell align="right"><strong>{money(ivaTotal, currency)}</strong></TableCell>
                      <TableCell align="right"><strong>{money(soldTotal, currency)}</strong></TableCell>
                      <TableCell />
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Paper>
        </Grid>

        <Grid item xs={12} lg={4}>
          <Paper sx={{ p: 3, mb: 3 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>{t('image.title')}</Typography>
            {galleryImages.length > 0 ? (
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: galleryImages.length > 1 ? 'repeat(2, 1fr)' : '1fr',
                  gap: 1
                }}
              >
                {galleryImages.map((image) => (
                  <Box
                    key={image.id}
                    component="img"
                    src={imageSrc(id, image)}
                    alt={image.alt || quote.title}
                    sx={{
                      width: '100%',
                      height: galleryImages.length > 1 ? 140 : 300,
                      objectFit: 'contain',
                      backgroundColor: 'background.default',
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: 'divider',
                      p: 1
                    }}
                  />
                ))}
              </Box>
            ) : (
              <Box sx={{ border: '1px dashed', borderColor: 'divider', borderRadius: 2, p: 3, textAlign: 'center', color: 'text.secondary' }}>
                <ImageIcon sx={{ fontSize: 36, mb: 1 }} />
                <Typography variant="body2">{t('image.noPrimary')}</Typography>
              </Box>
            )}
            {images.length > 0 && (
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 1, mt: 2 }}>
                {images.map((image) => (
                  <Box key={image.id} sx={{ position: 'relative' }}>
                    <Box
                      component="img"
                      src={imageSrc(id, image)}
                      alt={image.alt || image.filename}
                      sx={{
                        width: '100%',
                        height: 78,
                        objectFit: 'cover',
                        borderRadius: 1,
                        border: image.is_primary ? '2px solid' : '1px solid',
                        borderColor: image.is_primary ? 'primary.main' : 'divider'
                      }}
                    />
                    <Box sx={{ position: 'absolute', top: 2, right: 2, display: 'flex', gap: 0.25 }}>
                      <IconButton
                        size="small"
                        onClick={() => markPrimaryImage(image)}
                        aria-label={t('image.markPrimary')}
                        sx={{ backgroundColor: 'rgba(0,0,0,0.55)', color: image.is_primary ? '#FFD54F' : '#fff' }}
                      >
                        {image.is_primary ? <StarIcon fontSize="small" /> : <StarBorderIcon fontSize="small" />}
                      </IconButton>
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => requestRemoveImage(image.id)}
                        aria-label={t('image.deleteImage')}
                        sx={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
                      >
                        <DeleteIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  </Box>
                ))}
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 2 }}>
              <Button
                size="small"
                variant="outlined"
                startIcon={<AddPhotoAlternateIcon />}
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingImage}
              >
                {uploadingImage ? t('image.uploading') : t('image.add')}
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={(event) => handleImageUpload(event.target.files?.[0])}
              />
            </Box>

            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
              {t('image.primaryHint')}
            </Typography>
          </Paper>

          <Paper sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>{t('account.title')}</Typography>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="body2">{t('account.totalQuoted')}</Typography>
              <Typography variant="body2">{money(total, currency)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="body2">{t('account.soldSubtotal')}</Typography>
              <Typography variant="body2">{money(netTotal, currency)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="body2">{t('account.soldIva')}</Typography>
              <Typography variant="body2">{money(ivaTotal, currency)}</Typography>
            </Box>
            <Divider sx={{ my: 1 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
              <Typography variant="body2" fontWeight="bold">{t('account.balance')}</Typography>
              <Typography variant="body2" fontWeight="bold">{money(balance, currency)}</Typography>
            </Box>
            <Typography variant="caption" color="text.secondary">
              {t('account.ivaNote')}
            </Typography>
          </Paper>
        </Grid>
      </Grid>

      <Dialog open={saleDialogOpen} onClose={() => setSaleDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>{t('saleDialog.title')}</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                label={t('saleDialog.saleDate')}
                type="date"
                fullWidth
                value={saleForm.sale_date}
                onChange={(event) => updateSaleField('sale_date', event.target.value)}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label={t('saleDialog.amount')}
                type="number"
                fullWidth
                value={saleForm.amount}
                onChange={(event) => updateSaleField('amount', event.target.value)}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                select
                label={t('saleDialog.paymentMethod')}
                fullWidth
                value={saleForm.payment_method}
                onChange={(event) => updateSaleField('payment_method', event.target.value)}
              >
                <MenuItem value="Transferencia">{t('saleDialog.paymentMethods.transfer')}</MenuItem>
                <MenuItem value="Efectivo">{t('saleDialog.paymentMethods.cash')}</MenuItem>
                <MenuItem value="Tarjeta">{t('saleDialog.paymentMethods.card')}</MenuItem>
                <MenuItem value="Otro">{t('saleDialog.paymentMethods.other')}</MenuItem>
              </TextField>
            </Grid>
            {saleForm.payment_method === 'Transferencia' && (
              <Grid item xs={12} sm={6}>
                <TextField
                  label={t('saleDialog.bankReference')}
                  fullWidth
                  value={saleForm.bank_reference}
                  onChange={(event) => updateSaleField('bank_reference', event.target.value)}
                  helperText={t('saleDialog.bankReferenceHelper')}
                />
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <TextField
                label={t('saleDialog.iva')}
                type="number"
                fullWidth
                value={saleForm.iva_amount}
                onChange={(event) => updateSaleField('iva_amount', event.target.value)}
                helperText={t('saleDialog.ivaHelper', { rate: taxRate })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                label={t('saleDialog.notes')}
                fullWidth
                value={saleForm.notes}
                onChange={(event) => updateSaleField('notes', event.target.value)}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSaleDialogOpen(false)}>{t('actions.cancel')}</Button>
          <Button variant="contained" onClick={handleSaveSale} disabled={savingSale}>
            {savingSale ? t('actions.saving') : t('actions.saveSale')}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(imageToDelete)} onClose={() => setImageToDelete(null)}>
        <DialogTitle>{t('image.deleteTitle')}</DialogTitle>
        <DialogContent>
          <DialogContentText>{t('image.confirmDelete')}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setImageToDelete(null)}>{t('actions.cancel')}</Button>
          <Button onClick={confirmRemoveImage} color="error">{t('actions.delete')}</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deleteDialogOpen} onClose={() => setDeleteDialogOpen(false)}>
        <DialogTitle>{t('deleteDialog.title')}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {t('deleteDialog.content', { title: quote.title })}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialogOpen(false)}>{t('actions.cancel')}</Button>
          <Button onClick={handleDeleteQuote} color="error" disabled={deleting}>
            {deleting ? <CircularProgress size={20} /> : t('actions.delete')}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

function quotedIva(total, taxRate) {
  if (!(taxRate > 0) || !(total > 0)) return 0;
  return total - total / (1 + taxRate / 100);
}

export default ViewQuote;
