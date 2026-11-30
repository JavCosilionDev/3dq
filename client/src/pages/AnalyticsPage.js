import React, { useContext, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Grid,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography
} from '@mui/material';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import { PointOfSale as PointOfSaleIcon } from '@mui/icons-material';
import SettingsContext from '../context/SettingsContext';

const PALETTE = ['#0060FA', '#95BCFC', '#DAE7FE', '#2E7D32', '#F9A825', '#7B1FA2', '#D32F2F', '#00838F'];

function money(value, symbol) {
  return `${symbol}${(Number(value) || 0).toFixed(2)}`;
}

function grams(value) {
  const amount = Number(value) || 0;
  return amount >= 1000 ? `${(amount / 1000).toFixed(2)} kg` : `${amount.toFixed(0)} g`;
}

function ChartCard({ title, subtitle, children, height = 280 }) {
  return (
    <Paper sx={{ p: 2.5, height: '100%' }}>
      <Typography variant="h6">{title}</Typography>
      {subtitle && (
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
          {subtitle}
        </Typography>
      )}
      <Box sx={{ width: '100%', height }}>
        <ResponsiveContainer width="100%" height="100%">
          {children}
        </ResponsiveContainer>
      </Box>
    </Paper>
  );
}

function Metric({ label, value, hint, color }) {
  return (
    <Paper sx={{ p: 2.5, height: '100%' }}>
      <Typography variant="body2" color="text.secondary">{label}</Typography>
      <Typography variant="h5" fontWeight="bold" color={color || 'text.primary'}>{value}</Typography>
      {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
    </Paper>
  );
}

function AnalyticsPage() {
  const { t, i18n } = useTranslation('analytics');
  const { settings } = useContext(SettingsContext);
  const currency = settings.currency_symbol || '$';
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch(`/api/analytics?locale=${i18n.language}`);
        const result = await response.json();

        if (!response.ok) {
          throw new Error(t('loadError'));
        }

        setData(result);
      } catch (loadError) {
        setError(loadError.message);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [i18n.language]);

  const summary = data?.summary || {};
  const weekly = data?.weekly || [];
  const monthly = data?.monthly || [];
  const materials = data?.materials || [];
  const colors = data?.colors || [];
  const payments = data?.payments || [];
  const models = data?.models || [];
  const printers = data?.printers || [];

  const purgeByColor = useMemo(
    () => (data?.colors || []).filter((color) => color.purge > 0).slice(0, 8),
    [data]
  );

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

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 3 }}>
        <Box>
          <Typography variant="h4">{t('title')}</Typography>
          <Typography variant="body2" color="text.secondary">
            {t('subtitle')}
          </Typography>
        </Box>
        <Button variant="outlined" component={Link} to="/sales" startIcon={<PointOfSaleIcon />}>
          {t('actions.viewSales')}
        </Button>
      </Box>

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Metric
            label={t('kpi.revenue.label')}
            value={money(summary.revenue, currency)}
            hint={t('kpi.revenue.hint', { count: summary.saleCount || 0 })}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Metric
            label={t('kpi.iva.label')}
            value={money(summary.iva, currency)}
            hint={t('kpi.iva.hint', { value: money(summary.net, currency) })}
            color="primary.main"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Metric
            label={t('kpi.averageTicket.label')}
            value={money(summary.averageTicket, currency)}
            hint={t('kpi.averageTicket.hint', { count: summary.soldQuotes || 0 })}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Metric
            label={t('kpi.conversion.label')}
            value={`${summary.conversion || 0}%`}
            hint={t('kpi.conversion.hint', {
              sold: summary.soldQuotes || 0,
              total: summary.totalQuotes || 0
            })}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={8}>
          <ChartCard title={t('charts.weekly.title')} subtitle={t('charts.weekly.subtitle')}>
            <AreaChart data={weekly} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <defs>
                <linearGradient id="weeklyFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0060FA" stopOpacity={0.6} />
                  <stop offset="95%" stopColor="#0060FA" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#9aa4b2" />
              <YAxis tick={{ fontSize: 12 }} stroke="#9aa4b2" />
              <Tooltip
                formatter={(value) => money(value, currency)}
                contentStyle={{ background: '#1e1e1e', border: '1px solid #333' }}
              />
              <Area type="monotone" dataKey="total" name={t('charts.weekly.series')} stroke="#0060FA" fill="url(#weeklyFill)" strokeWidth={2} />
            </AreaChart>
          </ChartCard>
        </Grid>
        <Grid item xs={12} md={4}>
          <ChartCard title={t('charts.payments.title')} subtitle={t('charts.payments.subtitle')}>
            <PieChart>
              <Pie data={payments} dataKey="total" nameKey="name" innerRadius={52} outerRadius={88} paddingAngle={2}>
                {payments.map((entry, index) => (
                  <Cell key={entry.name} fill={PALETTE[index % PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => money(value, currency)} contentStyle={{ background: '#1e1e1e', border: '1px solid #333' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ChartCard>
        </Grid>
      </Grid>

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={8}>
          <ChartCard title={t('charts.monthly.title')} subtitle={t('charts.monthly.subtitle')}>
            <BarChart data={monthly} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis dataKey="label" tick={{ fontSize: 12 }} stroke="#9aa4b2" />
              <YAxis tick={{ fontSize: 12 }} stroke="#9aa4b2" />
              <Tooltip formatter={(value) => money(value, currency)} contentStyle={{ background: '#1e1e1e', border: '1px solid #333' }} />
              <Bar dataKey="total" name={t('charts.monthly.series')} fill="#95BCFC" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ChartCard>
        </Grid>
        <Grid item xs={12} md={4}>
          <ChartCard title={t('charts.materials.title')} subtitle={t('charts.materials.subtitle')}>
            <PieChart>
              <Pie data={materials} dataKey="grams" nameKey="name" outerRadius={92}>
                {materials.map((entry, index) => (
                  <Cell key={entry.name} fill={PALETTE[index % PALETTE.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value) => grams(value)} contentStyle={{ background: '#1e1e1e', border: '1px solid #333' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
            </PieChart>
          </ChartCard>
        </Grid>
      </Grid>

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid item xs={12} md={4}>
          <Metric label={t('metrics.filament.label')} value={grams(summary.filamentGrams)} hint={t('metrics.filament.hint')} />
        </Grid>
        <Grid item xs={12} md={4}>
          <Metric label={t('metrics.purge.label')} value={grams(summary.purgeGrams)} hint={t('metrics.purge.hint', { value: summary.wasteRatio || 0 })} color="warning.main" />
        </Grid>
        <Grid item xs={12} md={4}>
          <Metric label={t('metrics.printTime.label')} value={`${summary.printHours || 0} h`} hint={t('metrics.printTime.hint')} />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid item xs={12} md={6}>
          <ChartCard title={t('charts.purge.title')} subtitle={t('charts.purge.subtitle')} height={300}>
            {purgeByColor.length === 0 ? (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                <Typography variant="body2" color="text.secondary">
                  {t('charts.purge.empty')}
                </Typography>
              </Box>
            ) : (
              <BarChart data={purgeByColor} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                <XAxis type="number" tick={{ fontSize: 12 }} stroke="#9aa4b2" />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={110}
                  tick={{ fontSize: 12 }}
                  stroke="#9aa4b2"
                />
                <Tooltip formatter={(value) => grams(value)} contentStyle={{ background: '#1e1e1e', border: '1px solid #333' }} />
                <Bar dataKey="purge" name={t('charts.purge.series')} radius={[0, 6, 6, 0]}>
                  {purgeByColor.map((entry) => (
                    <Cell key={`${entry.material}-${entry.name}`} fill={entry.hex || '#F9A825'} />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ChartCard>
        </Grid>
        <Grid item xs={12} md={6}>
          <ChartCard title={t('charts.colors.title')} subtitle={t('charts.colors.subtitle')} height={300}>
            <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>{t('charts.colors.columns.color')}</TableCell>
                    <TableCell>{t('charts.colors.columns.material')}</TableCell>
                    <TableCell align="right">{t('charts.colors.columns.used')}</TableCell>
                    <TableCell align="right">{t('charts.colors.columns.purge')}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {colors.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} align="center">{t('charts.colors.empty')}</TableCell>
                    </TableRow>
                  ) : colors.map((color) => (
                    <TableRow key={`${color.material}-${color.name}`}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box
                            sx={{
                              width: 12,
                              height: 12,
                              borderRadius: '50%',
                              backgroundColor: color.hex || '#95BCFC',
                              border: '1px solid',
                              borderColor: 'divider'
                            }}
                          />
                          {color.name}
                        </Box>
                      </TableCell>
                      <TableCell>{color.material}</TableCell>
                      <TableCell align="right">{grams(color.grams)}</TableCell>
                      <TableCell align="right">{grams(color.purge)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          </ChartCard>
        </Grid>
      </Grid>

      <Grid container spacing={3} sx={{ mt: 0.5 }}>
        <Grid item xs={12} md={7}>
          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1 }}>{t('topModels.title')}</Typography>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{t('topModels.columns.model')}</TableCell>
                  <TableCell>{t('topModels.columns.folio')}</TableCell>
                  <TableCell align="right">{t('topModels.columns.sales')}</TableCell>
                  <TableCell align="right">{t('topModels.columns.revenue')}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {models.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} align="center">{t('topModels.empty')}</TableCell>
                  </TableRow>
                ) : models.map((model) => (
                  <TableRow key={`${model.quote_number}-${model.name}`}>
                    <TableCell>{model.name}</TableCell>
                    <TableCell>{model.quote_number}</TableCell>
                    <TableCell align="right">{model.count}</TableCell>
                    <TableCell align="right">{money(model.total, currency)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </Grid>
        <Grid item xs={12} md={5}>
          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1 }}>{t('printers.title')}</Typography>
            {printers.length === 0 ? (
              <Typography variant="body2" color="text.secondary">{t('printers.empty')}</Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {printers.map((printer) => (
                  <Box key={printer.name} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                    <Typography variant="body2">{printer.name}</Typography>
                    <Chip size="small" label={t('printers.jobs', {
                      count: printer.jobs,
                      hours: (printer.minutes / 60).toFixed(1)
                    })} />
                  </Box>
                ))}
              </Box>
            )}
          </Paper>
        </Grid>
      </Grid>
    </Box>
  );
}

export default AnalyticsPage;
