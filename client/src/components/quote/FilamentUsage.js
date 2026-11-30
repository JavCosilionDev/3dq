import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Grid,
  TextField,
  Typography,
  Paper,
  Autocomplete,
  IconButton,
  InputAdornment,
  Box,
  Button
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon
} from '@mui/icons-material';

const DEFAULT_COLOR = '#95BCFC';

function normalizeSearch(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function buildFilamentRow(filament) {
  return {
    id: Date.now(),
    filament_id: filament.id,
    filament_name: filament.name,
    material: filament.type || filament.name,
    filament_price_per_gram: filament.price_per_kg / 1000,
    color_name: filament.color || '',
    color_hex: filament.tone || DEFAULT_COLOR,
    grams_used: 0,
    purge_grams: 0,
    total_cost: 0
  };
}

function FilamentUsage({
  filaments,
  quoteFilaments,
  setQuoteFilaments,
  currencySymbol,
  isEditMode = false
}) {
  const { t } = useTranslation('quoteBuilder');

  const addFilament = () => {
    if (filaments.length === 0) return;
    setQuoteFilaments([...quoteFilaments, buildFilamentRow(filaments[0])]);
  };

  const removeFilament = (id) => {
    setQuoteFilaments(quoteFilaments.filter((filament) => filament.id !== id));
  };

  const handleFilamentChange = (id, filamentId) => {
    const selectedFilament = filaments.find((filament) => filament.id === parseInt(filamentId));
    if (!selectedFilament) return;

    setQuoteFilaments(quoteFilaments.map((filament) => {
      if (filament.id !== id) return filament;
      const pricePerGram = selectedFilament.price_per_kg / 1000;
      return {
        ...filament,
        filament_id: selectedFilament.id,
        filament_name: selectedFilament.name,
        material: selectedFilament.type || selectedFilament.name,
        filament_price_per_gram: pricePerGram,
        color_name: selectedFilament.color || '',
        color_hex: selectedFilament.tone || DEFAULT_COLOR,
        total_cost: filament.grams_used * pricePerGram
      };
    }));
  };

  const updateFilament = (id, field, value) => {
    setQuoteFilaments(quoteFilaments.map((filament) => {
      if (filament.id !== id) return filament;

      const next = { ...filament, [field]: value };
      if (field === 'grams_used' || field === 'filament_price_per_gram') {
        next.total_cost = (parseFloat(next.grams_used) || 0) * (parseFloat(next.filament_price_per_gram) || 0);
      }
      return next;
    }));
  };

  const totalFilamentCost = quoteFilaments.reduce((sum, filament) => sum + Number(filament.total_cost || 0), 0);

  // New quotes start with one filament, but editing never adds rows by itself.
  React.useEffect(() => {
    if (isEditMode || quoteFilaments.length > 0 || filaments.length === 0) {
      return;
    }

    const firstFilament = filaments[0];
    setQuoteFilaments([buildFilamentRow(firstFilament)]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditMode, quoteFilaments.length, filaments.length]);

  return (
    <Paper sx={{ p: { xs: 2, sm: 2.5 }, mb: 2, borderRadius: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap', mb: 2 }}>
        <Box>
          <Typography variant="h6">{t('filament.title')}</Typography>
          <Typography variant="caption" color="text.secondary">
            {t('filament.description')}
          </Typography>
        </Box>
        <Button
          size="small"
          variant="outlined"
          startIcon={<AddIcon />}
          onClick={addFilament}
          disabled={filaments.length === 0}
        >
          {t('filament.add')}
        </Button>
      </Box>

      {quoteFilaments.length === 0 && (
        <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
          {t('filament.empty')}
        </Typography>
      )}

      {quoteFilaments.map((filament) => (
        <Box
          key={filament.id}
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            p: 1.5,
            mb: 1.5
          }}
        >
          <Grid container spacing={1.5} alignItems="center">
            <Grid item xs={12} sm={6} md={3}>
              <Autocomplete
                size="small"
                options={filaments}
                value={filaments.find((option) => String(option.id) === String(filament.filament_id)) || null}
                onChange={(event, option) => {
                  if (option) handleFilamentChange(filament.id, option.id);
                }}
                getOptionLabel={(option) => option.name || ''}
                isOptionEqualToValue={(option, value) => String(option.id) === String(value.id)}
                openOnFocus
                filterOptions={(options, { inputValue }) => {
                  const query = normalizeSearch(inputValue).trim();
                  const selectedName = normalizeSearch(filament.filament_name);
                  if (!query || query === selectedName) return options;
                  return options.filter((option) => (
                    [option.name, option.type, option.color]
                      .some((field) => normalizeSearch(field).includes(query))
                  ));
                }}
                renderOption={(props, option) => (
                  <Box component="li" {...props} key={option.id} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box
                      sx={{
                        width: 14,
                        height: 14,
                        borderRadius: '50%',
                        flexShrink: 0,
                        backgroundColor: option.tone || DEFAULT_COLOR,
                        border: '1px solid',
                        borderColor: 'divider'
                      }}
                    />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" noWrap>{option.name}</Typography>
                      {option.color && (
                        <Typography variant="caption" color="text.secondary">{option.color}</Typography>
                      )}
                    </Box>
                  </Box>
                )}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label={t('filament.label')}
                    placeholder={t('filament.searchPlaceholder')}
                  />
                )}
                noOptionsText={t('filament.noOptions')}
              />
            </Grid>

            <Grid item xs={6} sm={3} md={2}>
              <TextField
                label={t('filament.color')}
                size="small"
                fullWidth
                value={filament.color_name || ''}
                InputProps={{ readOnly: true }}
              />
            </Grid>

            <Grid item xs={6} sm={3} md={1}>
              <TextField
                label={t('filament.tone')}
                type="color"
                size="small"
                fullWidth
                value={filament.color_hex || DEFAULT_COLOR}
                InputLabelProps={{ shrink: true }}
                InputProps={{ readOnly: true }}
                inputProps={{ 'aria-label': t('filament.colorAria') }}
                sx={{ '& input': { pointerEvents: 'none' } }}
              />
            </Grid>

            <Grid item xs={6} sm={3} md={1.5}>
              <TextField
                label={t('filament.used')}
                type="number"
                size="small"
                fullWidth
                value={filament.grams_used}
                onChange={(event) => updateFilament(filament.id, 'grams_used', event.target.value)}
                InputProps={{ endAdornment: <InputAdornment position="end">{t('units.g')}</InputAdornment> }}
              />
            </Grid>

            <Grid item xs={6} sm={3} md={1.5}>
              <TextField
                label={t('filament.purge')}
                type="number"
                size="small"
                fullWidth
                value={filament.purge_grams || 0}
                onChange={(event) => updateFilament(filament.id, 'purge_grams', event.target.value)}
                InputProps={{ endAdornment: <InputAdornment position="end">{t('units.g')}</InputAdornment> }}
              />
            </Grid>

            <Grid item xs={8} sm={6} md={2}>
              <TextField
                label={t('filament.cost')}
                size="small"
                fullWidth
                value={`${currencySymbol}${Number(filament.total_cost || 0).toFixed(2)}`}
                InputProps={{ readOnly: true }}
              />
            </Grid>

            <Grid item xs={4} sm={6} md={1} sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <IconButton
                color="error"
                onClick={() => removeFilament(filament.id)}
                aria-label={t('filament.remove')}
              >
                <DeleteIcon />
              </IconButton>
            </Grid>
          </Grid>
        </Box>
      ))}

      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap', mt: 1 }}>
        <Typography variant="caption" color="text.secondary">
          {t('filament.count', { count: quoteFilaments.length })}
        </Typography>
        <Typography variant="subtitle1" fontWeight="medium">
          {t('filament.total', { value: `${currencySymbol}${totalFilamentCost.toFixed(2)}` })}
        </Typography>
      </Box>
    </Paper>
  );
}

export default FilamentUsage;
