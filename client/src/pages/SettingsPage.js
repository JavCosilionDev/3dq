import React, { useState, useEffect, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Box,
  Button,
  Card,
  CardContent,
  CardHeader,
  Grid,
  Typography,
  TextField,
  InputAdornment,
  Snackbar,
  Alert,
  CircularProgress,
  Switch,
  FormControlLabel,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Divider,
  Link,
  Stack
} from '@mui/material';
import {
  GitHub as GitHubIcon,
  Check as CheckIcon
} from '@mui/icons-material';
import SettingsContext from '../context/SettingsContext';

function SettingsPage() {
  const { settings, setSettings } = useContext(SettingsContext);
  const { t, i18n } = useTranslation('settings');
  const [formData, setFormData] = useState({
    electricity_cost_per_kwh: '',
    labour_rate_per_hour: '',
    default_markup_percent: '',
    currency_symbol: '',
    quote_prefix: '',
    accent_color: '',
    company_name: '',
    spoolman_sync_enabled: 'false',
    spoolman_url: 'http://localhost:7912',
    tax_rate: '0',
    ui_language: 'en',
    pdf_language: 'es',
    pdf_brand_name: 'Impremática',
    pdf_brand_url: 'imprematica.com',
    pdf_logo_path: 'assets/images/imprematica-logo.png',
    pdf_template_version: 'imprematica-v1',
    pdf_currency_code: 'MXN',
    pdf_shipping_note: 'Entrega estimada: 2 días hábiles en promedio.'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (settings) {
      setFormData({
        electricity_cost_per_kwh: settings.electricity_cost_per_kwh || '',
        labour_rate_per_hour: settings.labour_rate_per_hour || '',
        default_markup_percent: settings.default_markup_percent || '',
        currency_symbol: settings.currency_symbol || '',
        quote_prefix: settings.quote_prefix || '',
        accent_color: settings.accent_color || '#0060FA',
        company_name: settings.company_name || 'Impremática',
        spoolman_sync_enabled: settings.spoolman_sync_enabled || 'false',
        spoolman_url: settings.spoolman_url || 'http://localhost:7912',
        tax_rate: settings.tax_rate || '0',
        ui_language: settings.ui_language || 'en',
        pdf_language: settings.pdf_language || 'es',
        pdf_brand_name: settings.pdf_brand_name || 'Impremática',
        pdf_brand_url: settings.pdf_brand_url || 'imprematica.com',
        pdf_logo_path: settings.pdf_logo_path || 'assets/images/imprematica-logo.png',
        pdf_template_version: settings.pdf_template_version || 'imprematica-v1',
        pdf_currency_code: settings.pdf_currency_code || 'MXN',
        pdf_shipping_note: settings.pdf_shipping_note || 'Entrega estimada: 2 días hábiles en promedio.'
      });
      setLoading(false);
    }
  }, [settings]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSwitchChange = (e) => {
    const { name, checked } = e.target;
    setFormData({ ...formData, [name]: checked.toString() });
  };

  const [testingConnection, setTestingConnection] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState(null);

  const testSpoolmanConnection = async () => {
    setTestingConnection(true);
    setConnectionStatus(null);

    try {
      const response = await fetch('/api/spoolman/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: formData.spoolman_url })
      });

      const data = await response.json();

      if (response.ok) {
        setConnectionStatus({ success: true, message: data.message });
      } else {
        setConnectionStatus({ success: false, message: data.error || t('spoolmanConnectError') });
      }
    } catch (requestError) {
      console.error('Error testing Spoolman connection:', requestError);
      setConnectionStatus({ success: false, message: requestError.message });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    setSaving(true);
    setError(null);

    try {
      const response = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        throw new Error('settings-update-failed');
      }

      const data = await response.json();
      setSettings(data);

      if (data.ui_language && data.ui_language !== i18n.language) {
        await i18n.changeLanguage(data.ui_language);
      }

      setSuccess(true);
    } catch (saveError) {
      console.error('Error saving settings:', saveError);
      setError(t('saveError'));
    } finally {
      setSaving(false);
    }
  };

  const handleCloseSuccess = () => {
    setSuccess(false);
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
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Typography variant="h4" component="h1">
          {t('title')}
        </Typography>
        <Button
          variant="contained"
          color="primary"
          onClick={handleSubmit}
          disabled={saving}
          startIcon={saving ? <CircularProgress size={18} color="inherit" /> : <CheckIcon />}
        >
          {saving ? t('saving') : t('apply')}
        </Button>
      </Box>

      <Card sx={{ mb: 4, backgroundColor: 'background.paper' }}>
        <CardHeader title={t('languageSection')} />
        <CardContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {t('languageHint')}
          </Typography>
          <Grid container spacing={3}>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel id="ui-language-label">{t('interfaceLanguage')}</InputLabel>
                <Select
                  labelId="ui-language-label"
                  name="ui_language"
                  value={formData.ui_language}
                  onChange={handleInputChange}
                  label={t('interfaceLanguage')}
                >
                  <MenuItem value="en">{t('english')}</MenuItem>
                  <MenuItem value="es">{t('spanish')}</MenuItem>
                </Select>
              </FormControl>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                {t('interfaceHint')}
              </Typography>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel id="pdf-language-label">{t('pdfLanguage')}</InputLabel>
                <Select
                  labelId="pdf-language-label"
                  name="pdf_language"
                  value={formData.pdf_language}
                  onChange={handleInputChange}
                  label={t('pdfLanguage')}
                >
                  <MenuItem value="es">{t('spanish')}</MenuItem>
                  <MenuItem value="en">{t('english')}</MenuItem>
                </Select>
              </FormControl>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                {t('pdfHint')}
              </Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card sx={{ mb: 4, backgroundColor: 'background.paper' }}>
        <CardHeader title={t('generalSection')} />
        <CardContent>
          <Box>
            <Grid container spacing={3}>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="electricity_cost_per_kwh"
                  label={t('electricityCost')}
                  type="number"
                  value={formData.electricity_cost_per_kwh}
                  onChange={handleInputChange}
                  fullWidth
                  required
                  helperText={t('electricityHint')}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="labour_rate_per_hour"
                  label={t('labourRate')}
                  type="number"
                  value={formData.labour_rate_per_hour}
                  onChange={handleInputChange}
                  fullWidth
                  required
                  helperText={t('labourHint')}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="default_markup_percent"
                  label={t('defaultMarkup')}
                  type="number"
                  value={formData.default_markup_percent}
                  onChange={handleInputChange}
                  fullWidth
                  required
                  InputProps={{
                    endAdornment: <InputAdornment position="end">%</InputAdornment>
                  }}
                  helperText={t('markupHint')}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="tax_rate"
                  label={t('taxRate')}
                  type="number"
                  value={formData.tax_rate}
                  onChange={handleInputChange}
                  fullWidth
                  InputProps={{
                    endAdornment: <InputAdornment position="end">%</InputAdornment>
                  }}
                  helperText={t('taxHint')}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="currency_symbol"
                  label={t('currencySymbol')}
                  value={formData.currency_symbol}
                  onChange={handleInputChange}
                  fullWidth
                  required
                  helperText={t('currencyHint')}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="company_name"
                  label={t('companyName')}
                  value={formData.company_name}
                  onChange={handleInputChange}
                  fullWidth
                  required
                  helperText={t('companyHint')}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  name="quote_prefix"
                  label={t('quotePrefix')}
                  value={formData.quote_prefix}
                  onChange={handleInputChange}
                  fullWidth
                  required
                  helperText={t('quotePrefixHint')}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                    <TextField
                      name="accent_color"
                      label={t('accentColor')}
                      type="color"
                      value={formData.accent_color}
                      onChange={handleInputChange}
                      fullWidth
                      required
                      sx={{ '& input': { height: 40, cursor: 'pointer' } }}
                    />
                    <Button
                      variant="outlined"
                      size="small"
                      onClick={() => setFormData({ ...formData, accent_color: '#0060FA' })}
                      sx={{ mt: 1 }}
                    >
                      {t('reset')}
                    </Button>
                  </Box>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5 }}>
                    {t('accentHint')}
                  </Typography>
                </Box>
              </Grid>
            </Grid>
          </Box>
        </CardContent>
      </Card>

      <Card sx={{ mb: 4, backgroundColor: 'background.paper' }}>
        <CardHeader title={t('pdfSection')} />
        <CardContent>
          <Grid container spacing={3}>
            <Grid item xs={12} sm={6}>
              <TextField
                name="pdf_brand_name"
                label={t('pdfBrand')}
                value={formData.pdf_brand_name}
                onChange={handleInputChange}
                fullWidth
                required
                helperText={t('pdfBrandHint')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="pdf_brand_url"
                label={t('pdfUrl')}
                value={formData.pdf_brand_url}
                onChange={handleInputChange}
                fullWidth
                helperText={t('pdfUrlHint')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="pdf_logo_path"
                label={t('pdfLogo')}
                value={formData.pdf_logo_path}
                onChange={handleInputChange}
                fullWidth
                helperText={t('pdfLogoHint')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="pdf_template_version"
                label={t('pdfTemplate')}
                value={formData.pdf_template_version}
                onChange={handleInputChange}
                fullWidth
                helperText={t('pdfTemplateHint')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="pdf_currency_code"
                label={t('pdfCurrency')}
                value={formData.pdf_currency_code}
                onChange={handleInputChange}
                fullWidth
                helperText={t('pdfCurrencyHint')}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                name="pdf_shipping_note"
                label={t('shippingNote')}
                value={formData.pdf_shipping_note}
                onChange={handleInputChange}
                fullWidth
                helperText={t('shippingHint')}
              />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      <Card sx={{ mb: 4, backgroundColor: 'background.paper' }}>
        <CardHeader title={t('spoolmanSection')} />
        <CardContent>
          <Box>
            <Grid container spacing={3}>
              <Grid item xs={12}>
                <FormControlLabel
                  control={
                    <Switch
                      name="spoolman_sync_enabled"
                      checked={formData.spoolman_sync_enabled === 'true'}
                      onChange={handleSwitchChange}
                      color="primary"
                    />
                  }
                  label={t('spoolmanSync')}
                />
              </Grid>
              <Grid item xs={12} sm={8}>
                <TextField
                  name="spoolman_url"
                  label={t('spoolmanUrl')}
                  value={formData.spoolman_url}
                  onChange={handleInputChange}
                  fullWidth
                  helperText={t('spoolmanUrlHint')}
                />
              </Grid>
              <Grid item xs={12}>
                <Button
                  variant="outlined"
                  onClick={testSpoolmanConnection}
                  disabled={testingConnection}
                  sx={{ mt: 1 }}
                >
                  {testingConnection ? <CircularProgress size={24} /> : t('testConnection')}
                </Button>

                {connectionStatus && (
                  <Alert
                    severity={connectionStatus.success ? 'success' : 'error'}
                    sx={{ mt: 1 }}
                  >
                    {connectionStatus.message}
                  </Alert>
                )}
              </Grid>
            </Grid>
          </Box>
        </CardContent>
      </Card>

      <Divider sx={{ mt: 4, mb: 2.5 }} />

      <Box component="footer">
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
        >
          <Box sx={{ maxWidth: 760 }}>
            <Typography variant="subtitle1" fontWeight="bold">
              {t('footer.project')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('footer.forkPrefix')}{' '}
              <Link
                href="https://github.com/Migz93/3dq"
                target="_blank"
                rel="noopener noreferrer"
                underline="hover"
              >
                3DQ
              </Link>
              {t('footer.forkSuffix')}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              {t('footer.contribution')}
            </Typography>
          </Box>

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ flexShrink: 0 }}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<GitHubIcon />}
              href="https://github.com/JavCosilionDev/3dq"
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('footer.repository')}
            </Button>
          </Stack>
        </Stack>

        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
          {t('footer.licenseLine')}
        </Typography>
      </Box>

      <Snackbar open={success} autoHideDuration={6000} onClose={handleCloseSuccess}>
        <Alert onClose={handleCloseSuccess} severity="success" sx={{ width: '100%' }}>
          {t('settingsSaved')}
        </Alert>
      </Snackbar>

      {error && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      )}
    </Box>
  );
}

export default SettingsPage;
