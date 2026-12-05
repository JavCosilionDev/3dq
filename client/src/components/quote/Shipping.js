import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  Grid,
  TextField,
  Typography,
  Paper,
  Box,
  Button
} from '@mui/material';
import {
  Add as AddIcon,
  Delete as DeleteIcon
} from '@mui/icons-material';

const EMPTY_SHIPPING = {
  enabled: false,
  address: '',
  address_ext: '',
  address_int: '',
  postal_code: '',
  city: '',
  state: '',
  notes: ''
};

function Shipping({ shipping, setShipping }) {
  const { t } = useTranslation('quoteBuilder');

  const update = (field, value) => {
    setShipping((current) => ({ ...current, [field]: value }));
  };

  const enableShipping = () => {
    setShipping((current) => ({ ...current, enabled: true }));
  };

  const removeShipping = () => {
    setShipping({ ...EMPTY_SHIPPING });
  };

  return (
    <Paper sx={{ p: { xs: 2, sm: 2.5 }, mb: 2, borderRadius: 2 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, flexWrap: 'wrap', mb: 2 }}>
        <Box>
          <Typography variant="h6">{t('shipping.title')}</Typography>
          <Typography variant="caption" color="text.secondary">
            {t('shipping.description')}
          </Typography>
        </Box>
        {shipping.enabled ? (
          <Button
            size="small"
            variant="outlined"
            color="error"
            startIcon={<DeleteIcon />}
            onClick={removeShipping}
          >
            {t('shipping.remove')}
          </Button>
        ) : (
          <Button
            size="small"
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={enableShipping}
          >
            {t('shipping.add')}
          </Button>
        )}
      </Box>

      {!shipping.enabled && (
        <Typography color="text.secondary" variant="body2" sx={{ mb: 2 }}>
          {t('shipping.empty')}
        </Typography>
      )}

      {shipping.enabled && (
        <Grid container spacing={1.5} sx={{ mb: 1.5 }}>
          <Grid item xs={12} sm={8}>
            <TextField
              label={t('shipping.address')}
              value={shipping.address}
              onChange={(event) => update('address', event.target.value)}
              fullWidth
              size="small"
            />
          </Grid>
          <Grid item xs={6} sm={2}>
            <TextField
              label={t('shipping.addressExt')}
              value={shipping.address_ext}
              onChange={(event) => update('address_ext', event.target.value)}
              fullWidth
              size="small"
            />
          </Grid>
          <Grid item xs={6} sm={2}>
            <TextField
              label={t('shipping.addressInt')}
              value={shipping.address_int}
              onChange={(event) => update('address_int', event.target.value)}
              fullWidth
              size="small"
            />
          </Grid>
          <Grid item xs={6} sm={3}>
            <TextField
              label={t('shipping.postalCode')}
              value={shipping.postal_code}
              onChange={(event) => update('postal_code', event.target.value)}
              fullWidth
              size="small"
            />
          </Grid>
          <Grid item xs={6} sm={4}>
            <TextField
              label={t('shipping.city')}
              value={shipping.city}
              onChange={(event) => update('city', event.target.value)}
              fullWidth
              size="small"
            />
          </Grid>
          <Grid item xs={12} sm={5}>
            <TextField
              label={t('shipping.state')}
              value={shipping.state}
              onChange={(event) => update('state', event.target.value)}
              fullWidth
              size="small"
            />
          </Grid>
        </Grid>
      )}

      <TextField
        label={t('shipping.notes')}
        value={shipping.notes}
        onChange={(event) => update('notes', event.target.value)}
        fullWidth
        size="small"
        multiline
        minRows={2}
        maxRows={4}
      />
    </Paper>
  );
}

export default Shipping;
