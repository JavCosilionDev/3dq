import React, { useState, useEffect, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Box,
  Button,
  Typography,
  Stepper,
  Step,
  StepLabel,
  CircularProgress,
  Alert,
  Paper
} from '@mui/material';
import {
  Save as SaveIcon,
  NavigateNext as NextIcon,
  NavigateBefore as BackIcon
} from '@mui/icons-material';
import SettingsContext from '../context/SettingsContext';

// Import quote components
import JobInfo from '../components/quote/JobInfo';
import FilamentUsage, { buildFilamentRow } from '../components/quote/FilamentUsage';
import HardwareUsage from '../components/quote/HardwareUsage';
import PrintSetup from '../components/quote/PrintSetup';
import Shipping from '../components/quote/Shipping';
import Labour from '../components/quote/Labour';
import CostSummary from '../components/quote/CostSummary';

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

function QuoteBuilder() {
  const navigate = useNavigate();
  const { id } = useParams();
  const { settings } = useContext(SettingsContext);
  const { t } = useTranslation('quoteBuilder');
  const taxRate = parseFloat(settings.tax_rate) || 0;
  
  // Check if we're editing an existing quote
  const isEditMode = !!id;
  
  // Step state
  const [activeStep, setActiveStep] = useState(0);
  const [maxStepReached, setMaxStepReached] = useState(0);
  const steps = [
    t('steps.info'),
    t('steps.filamentPrinting'),
    t('steps.hardware'),
    t('steps.shipping'),
    t('steps.labour'),
    t('steps.summary')
  ];
  
  // Data states
  const [filaments, setFilaments] = useState([]);
  const [hardwareItems, setHardwareItems] = useState([]);
  const [printers, setPrinters] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  
  // Form states
  const [formData, setFormData] = useState({
    quote_number: '',
    client_id: '',
    customer_name: t('jobInfo.publicGeneral'),
    title: '',
    date: new Date().toISOString().split('T')[0],
    description: '',
    notes: '',
    markup: 0,
    discount: 0,
    quantity: 1
  });
  
  const [quoteFilaments, setQuoteFilaments] = useState([]);
  const [quoteHardware, setQuoteHardware] = useState([]);
  const [shipping, setShipping] = useState({ ...EMPTY_SHIPPING });
  
  const [printSetup, setPrintSetup] = useState({
    printer_id: '',
    printer_name: '',
    print_time: 0,
    power_cost: 0,
    depreciation_cost: 0
  });
  
  const [labour, setLabour] = useState({
    design_minutes: 0,
    preparation_minutes: 5,
    post_processing_minutes: 5,
    other_minutes: 0,
    labour_rate_per_hour: 0,
    total_cost: 0
  });
  
  // Markup is now handled in formData
  const [totalCost, setTotalCost] = useState(0);
  const [manualTotal, setManualTotal] = useState(false);

  // Fetch data from API
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch active filaments
        const filamentsResponse = await fetch('/api/filaments/active');
        if (!filamentsResponse.ok) {
          throw new Error(t('errors.fetchFilaments'));
        }
        const filamentsData = await filamentsResponse.json();
        setFilaments(filamentsData);

        // Fetch active hardware
        const hardwareResponse = await fetch('/api/hardware/active');
        if (!hardwareResponse.ok) {
          throw new Error(t('errors.fetchHardware'));
        }
        const hardwareData = await hardwareResponse.json();
        setHardwareItems(hardwareData);

        // Fetch active printers
        const printersResponse = await fetch('/api/printers/active');
        if (!printersResponse.ok) {
          throw new Error(t('errors.fetchPrinters'));
        }
        const printersData = await printersResponse.json();
        setPrinters(printersData);

        // Fetch active clients
        const clientsResponse = await fetch('/api/clients/active');
        if (!clientsResponse.ok) {
          throw new Error(t('errors.fetchClients'));
        }
        const clientsData = await clientsResponse.json();
        setClients(clientsData.clients || []);

        setLoading(false);

        // Only initialize with default values if we're not in edit mode
        // Edit mode will load the quote data in a separate useEffect
        if (!isEditMode) {
          // Initialize with first filament if available
          if (filamentsData.length > 0) {
            setQuoteFilaments([buildFilamentRow(filamentsData[0])]);
          }

          // Initialize with first printer if available
          if (printersData.length > 0) {
            setPrintSetup(prev => ({
              ...prev,
              printer_id: printersData[0].id,
              printer_name: printersData[0].name
            }));
          }
        }
      } catch (error) {
        console.error('Error fetching data:', error);
        setError(error.message);
        setLoading(false);
      }
    };

    fetchData();
  }, [isEditMode]);
  
  // Fetch quote data if in edit mode
  useEffect(() => {
    const loadQuoteData = async () => {
      if (!isEditMode) return;
      
      try {
        setLoading(true);
        const response = await fetch(`/api/quotes/${id}`);
        if (!response.ok) {
          throw new Error(t('errors.fetchQuote'));
        }
        const data = await response.json();
        
        // Populate form data
        setFormData({
          quote_number: data.quote_number,
          client_id: data.client_id || '',
          customer_name: data.client_id
            ? data.customer_name
            : t('jobInfo.publicGeneral'),
          title: data.title || '',
          date: data.date,
          description: data.description || '',
          notes: data.notes || '',
          markup: data.markup_percent || 0,
          discount: data.discount_percent || 0,
          quantity: data.quantity || 1
        });
        
        // Populate filaments
        if (data.filaments && data.filaments.length > 0) {
          setQuoteFilaments(data.filaments.map(f => ({
            id: f.id,
            filament_id: f.filament_id,
            filament_name: f.filament_name,
            material: f.material || f.filament_name,
            filament_price_per_gram: f.filament_price_per_gram,
            color_name: f.color_name || '',
            color_hex: f.color_hex || '#95BCFC',
            grams_used: f.grams_used,
            purge_grams: f.purge_grams || 0,
            total_cost: f.total_cost
          })));
          
          // No need to set multi-material flag anymore
        }
        
        // Populate hardware
        if (data.hardware && data.hardware.length > 0) {
          setQuoteHardware(data.hardware.map(h => ({
            id: h.id,
            hardware_id: h.hardware_id,
            hardware_name: h.hardware_name,
            quantity: h.quantity,
            unit_price: h.unit_price,
            total_cost: h.total_cost
          })));
        }
        
        // Populate shipping; notes alone keep the compact step.
        if (data.shipping) {
          const hasShippingDetails = [
            'address',
            'address_ext',
            'address_int',
            'postal_code',
            'city',
            'state'
          ].some((field) => Boolean(data.shipping[field]));

          setShipping({
            enabled: hasShippingDetails,
            address: data.shipping.address || '',
            address_ext: data.shipping.address_ext || '',
            address_int: data.shipping.address_int || '',
            postal_code: data.shipping.postal_code || '',
            city: data.shipping.city || '',
            state: data.shipping.state || '',
            notes: data.shipping.notes || ''
          });
        } else {
          setShipping({ ...EMPTY_SHIPPING });
        }

        // Populate print setup
        if (data.print_setup) {
          setPrintSetup({
            printer_id: data.print_setup.printer_id,
            printer_name: data.print_setup.printer_name,
            print_time: data.print_setup.print_time,
            power_cost: data.print_setup.power_cost,
            depreciation_cost: data.print_setup.depreciation_cost
          });
        }
        
        // Populate labour, clearing the new-quote defaults for merged quotes
        if (data.labour) {
          setLabour({
            design_minutes: data.labour.design_minutes,
            preparation_minutes: data.labour.preparation_minutes,
            post_processing_minutes: data.labour.post_processing_minutes,
            other_minutes: data.labour.other_minutes,
            labour_rate_per_hour: data.labour.labour_rate_per_hour,
            total_cost: data.labour.total_cost
          });
        } else if (isEditMode) {
          setLabour({
            design_minutes: 0,
            preparation_minutes: 0,
            post_processing_minutes: 0,
            other_minutes: 0,
            labour_rate_per_hour: 0,
            total_cost: 0
          });
        }
        
        // Keep the saved total when it does not match the calculated breakdown.
        // Merged or negotiated quotes must not be re-priced just by opening the editor.
        const filamentTotal = (data.filaments || []).reduce((sum, item) => sum + Number(item.total_cost || 0), 0);
        const hardwareTotal = (data.hardware || []).reduce((sum, item) => sum + Number(item.total_cost || 0), 0);
        const printTotal = data.print_setup
          ? Number(data.print_setup.power_cost || 0) + Number(data.print_setup.depreciation_cost || 0)
          : 0;
        const labourTotal = Number(data.labour?.total_cost || 0);
        const baseSubtotal = (filamentTotal + hardwareTotal + printTotal + labourTotal) * (Number(data.quantity) || 1);
        const afterMarkup = baseSubtotal * (1 + (Number(data.markup_percent) || 0) / 100);
        const afterDiscount = afterMarkup * (1 - (Number(data.discount_percent) || 0) / 100);
        const calculatedTotal = afterDiscount * (1 + taxRate / 100);
        const hasBreakdown = Boolean(
          (data.filaments && data.filaments.length)
          || (data.hardware && data.hardware.length)
          || data.print_setup
          || data.labour
        );
        const savedTotal = Number(data.total_cost) || 0;

        setTotalCost(savedTotal);
        setManualTotal(!hasBreakdown || Math.abs(calculatedTotal - savedTotal) > 0.01);
        
        setLoading(false);
      } catch (error) {
        console.error('Error loading quote:', error);
        setError(t('errors.loadQuote'));
        setLoading(false);
      }
    };
    
    loadQuoteData();
  }, [id, isEditMode, taxRate]);

  // Keep the first field of each step visible after navigating.
  useEffect(() => {
    const main = document.querySelector('main');
    if (main) {
      main.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [activeStep]);

  const handleClientChange = (client) => {
    setFormData((current) => ({
      ...current,
      client_id: client?.id || '',
      customer_name: client?.id ? client.name : t('jobInfo.publicGeneral')
    }));
  };

  // Handle input changes for the form
  const handleInputChange = (e) => {    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
    
    // Update markup state when it changes in formData
    if (name === 'markup') {
      setManualTotal(false);
      setTotalCost(calculateTotalCost(value, formData.discount));
    }
    
    // Update total when discount changes
    if (name === 'discount') {
      setManualTotal(false);
      setTotalCost(calculateTotalCost(formData.markup, value));
    }
  };
  
  // Calculate total cost based on all components, final price with tax
  const calculateTotalCost = (markupValue, discountValue) => {
    const filamentTotal = quoteFilaments.reduce((sum, f) => sum + Number(f.total_cost || 0), 0);
    const hardwareTotal = quoteHardware.reduce((sum, h) => sum + Number(h.total_cost || 0), 0);
    const powerCost = Number(printSetup.power_cost || 0);
    const depreciationCost = Number(printSetup.depreciation_cost || 0);
    const labourCost = Number(labour.total_cost || 0);
    const quantity = parseInt(formData.quantity, 10) || 1;

    const subtotal = (filamentTotal + hardwareTotal + powerCost + depreciationCost + labourCost) * quantity;
    const markupAmount = subtotal * (markupValue / 100);
    const afterMarkup = subtotal + markupAmount;
    const discountAmount = afterMarkup * (discountValue / 100);
    const afterDiscount = afterMarkup - discountAmount;
    const taxAmount = taxRate > 0 ? afterDiscount * (taxRate / 100) : 0;

    return afterDiscount + taxAmount;
  };

  // Handle step navigation
  const handleNext = () => {
    setActiveStep((prevActiveStep) => {
      const nextStep = prevActiveStep + 1;
      // Update the max step reached if we're going to a new step
      if (nextStep > maxStepReached) {
        setMaxStepReached(nextStep);
      }
      return nextStep;
    });
  };

  const handleBack = () => {
    setActiveStep((prevActiveStep) => prevActiveStep - 1);
  };
  
  // Navigate directly to a specific step
  const handleStepClick = (stepIndex) => {
    // When editing an existing quote, allow navigation to any step
    // For new quotes, allow navigation to any step we've previously reached
    if (isEditMode || stepIndex <= maxStepReached) {
      setActiveStep(stepIndex);
    }
  };

  const selectInputText = (event) => {
    const target = event.target;
    if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') return;
    if (target.type === 'color' || target.type === 'checkbox' || target.type === 'radio') return;
    target.select();
  };

  // Validate current step
  const validateStep = () => {
    switch (activeStep) {
      case 0: // Job Info
        return formData.customer_name && formData.date && formData.title;
      case 1: // Filament and printing
        return isEditMode
          || (
            quoteFilaments.length > 0
            && quoteFilaments.every(f => f.grams_used > 0)
            && printSetup.printer_id
            && printSetup.print_time > 0
          );
      case 2: // Hardware
        return true; // Hardware is optional
      case 3: // Shipping
        return true; // Shipping is optional
      case 4: // Labour
        return true; // Labour fields have defaults
      case 5: // Summary
        return true;
      default:
        return true;
    }
  };

  // Save quote
  const saveQuote = async () => {
    setSaving(true);
    setError(null);

    try {
      // Prepare quote data. The quote number is assigned by the server.
      const quoteData = {
        title: formData.title,
        client_id: formData.client_id || null,
        customer_name: formData.client_id
          ? formData.customer_name
          : t('jobInfo.publicGeneral'),
        date: formData.date,
        description: formData.description,
        notes: formData.notes,
        markup_percent: formData.markup,
        discount_percent: formData.discount,
        quantity: formData.quantity,
        total_cost: totalCost,
        
        // Filament data
        filaments: quoteFilaments.map(f => ({
          filament_id: parseInt(f.filament_id),
          filament_name: f.filament_name,
          material: f.material || f.filament_name,
          filament_price_per_gram: Number(f.filament_price_per_gram) || 0,
          color_name: f.color_name || null,
          color_hex: f.color_hex || null,
          grams_used: Number(f.grams_used) || 0,
          purge_grams: Number(f.purge_grams) || 0,
          total_cost: Number(f.total_cost) || 0
        })),
        
        // Hardware data
        hardware: quoteHardware.map(h => ({
          hardware_id: parseInt(h.hardware_id),
          hardware_name: h.hardware_name,
          quantity: h.quantity,
          unit_price: h.unit_price,
          total_cost: h.total_cost
        })),
        
        // Print setup data
        print_setup: printSetup.printer_id && Number(printSetup.print_time) > 0
          ? {
              printer_id: parseInt(printSetup.printer_id),
              printer_name: printSetup.printer_name,
              print_time: printSetup.print_time,
              power_cost: printSetup.power_cost,
              depreciation_cost: printSetup.depreciation_cost
            }
          : null,
        
        // Labour data
        labour: (
          Number(labour.design_minutes) > 0
          || Number(labour.preparation_minutes) > 0
          || Number(labour.post_processing_minutes) > 0
          || Number(labour.other_minutes) > 0
        )
          ? {
              design_minutes: parseInt(labour.design_minutes) || 0,
              preparation_minutes: parseInt(labour.preparation_minutes) || 0,
              post_processing_minutes: parseInt(labour.post_processing_minutes) || 0,
              other_minutes: parseInt(labour.other_minutes) || 0,
              labour_rate_per_hour: parseFloat(labour.labour_rate_per_hour) || 0,
              total_cost: labour.total_cost
            }
          : null,

        // Delivery data
        shipping
      };

      // Save or update quote
      const saveResponse = await fetch(isEditMode ? `/api/quotes/${id}` : '/api/quotes', {
        method: isEditMode ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(quoteData),
      });

      if (!saveResponse.ok) {
        throw new Error(t('errors.saveQuote'));
      }

      const savedQuote = await saveResponse.json();
      
      // Navigate to the saved quote
      // For edit mode, use the existing ID if savedQuote.id is undefined
      const quoteId = isEditMode ? (savedQuote.id || id) : savedQuote.id;
      navigate(`/quote/${quoteId}`);
    } catch (error) {
      console.error('Error saving quote:', error);
      setError(error.message);
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  // Render step content
  const getStepContent = (step) => {
    switch (step) {
      case 0:
        return (
          <JobInfo 
            formData={formData} 
            handleInputChange={handleInputChange}
            handleClientChange={handleClientChange}
            clients={clients}
            isEditMode={isEditMode}
          />
        );
      case 1:
        return (
          <>
            <FilamentUsage
              filaments={filaments}
              quoteFilaments={quoteFilaments}
              setQuoteFilaments={setQuoteFilaments}
              currencySymbol={settings.currency_symbol}
              isEditMode={isEditMode}
            />
            <PrintSetup
              printers={printers}
              printSetup={printSetup}
              setPrintSetup={setPrintSetup}
              currencySymbol={settings.currency_symbol}
            />
          </>
        );
      case 2:
        return (
          <HardwareUsage 
            hardwareItems={hardwareItems} 
            quoteHardware={quoteHardware} 
            setQuoteHardware={setQuoteHardware}
            currencySymbol={settings.currency_symbol}
          />
        );
      case 3:
        return (
          <Shipping
            shipping={shipping}
            setShipping={setShipping}
          />
        );
      case 4:
        return (
          <Labour 
            labour={labour} 
            setLabour={setLabour}
            currencySymbol={settings.currency_symbol}
          />
        );
      case 5:
        return (
          <CostSummary
            quoteFilaments={quoteFilaments}
            quoteHardware={quoteHardware}
            printSetup={printSetup}
            labour={labour}
            markup={parseFloat(formData.markup) || 0}
            discount={parseFloat(formData.discount) || 0}
            quantity={parseInt(formData.quantity) || 1}
            totalCost={totalCost}
            setTotalCost={setTotalCost}
            manualTotal={manualTotal}
            setManualTotal={setManualTotal}
            onUseCalculated={() => setManualTotal(false)}
            currencySymbol={settings.currency_symbol || '$'}
          />
        );
      default:
        return t('page.unknownStep');
    }
  };

  return (
    <Box onFocus={selectInputText}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 2, flexWrap: 'wrap', mb: { xs: 2, md: 2.5 } }}>
        <Box>
          <Typography variant="h4" component="h1">
            {isEditMode ? t('page.titleEdit') : t('page.titleNew')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {steps[activeStep]} · {t('page.stepProgress', { current: activeStep + 1, total: steps.length })}
          </Typography>
        </Box>
        {formData.quote_number && (
          <Typography variant="body2" color="text.secondary">
            {formData.quote_number}
          </Typography>
        )}
      </Box>

      <Box sx={{ overflowX: 'auto', pb: 0.5 }}>
        <Stepper
          activeStep={activeStep}
          nonLinear
          sx={{
            mb: { xs: 2, md: 2.5 },
            '& .MuiStepLabel-label': {
              fontSize: { xs: 12, md: 13 },
              mt: 0.5
            },
            '& .MuiStepIcon-root': {
              fontSize: 22
            },
            '& .MuiStepLabel-root': {
              ...(isEditMode && {
                '& .MuiStepIcon-root': {
                  '&:not(.Mui-active):not(.Mui-completed)': {
                    color: 'primary.light'
                  }
                }
              }),
              ...(!isEditMode && {
                '& .MuiStepIcon-root': {
                  '&:not(.Mui-active):not(.Mui-completed)': {
                    '&.MuiStepIcon-root[data-reached="true"]': {
                      color: 'primary.light'
                    }
                  }
                }
              })
            }
          }}
        >
          {steps.map((label, index) => (
            <Step key={label}>
              <StepLabel 
                sx={{
                  '& .MuiStepLabel-labelContainer': {
                    // Hide text on very small screens
                    display: { xs: 'none', sm: 'block' },
                    // Make future step labels slightly darker than default if they're accessible
                    ...((isEditMode || (index <= maxStepReached && index > activeStep)) && {
                      color: 'text.primary'
                    })
                  },
                  ...((isEditMode || index <= maxStepReached) && {
                    cursor: 'pointer',
                    '&:hover': {
                      '& .MuiStepLabel-label': {
                        color: 'primary.main'
                      }
                    }
                  }),
                  // Add custom styling for the step icon
                  '& .MuiStepIcon-root': {
                    // This will be used by our CSS selector
                    ...(index <= maxStepReached && {
                      '&::after': {
                        content: '"reached"'
                      }
                    })
                  }
                }}
                onClick={() => handleStepClick(index)}
                // Add a data attribute to indicate if this step has been reached
                StepIconProps={{
                  'data-reached': index <= maxStepReached
                }}
              >
                {label}
              </StepLabel>
            </Step>
          ))}
        </Stepper>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {getStepContent(activeStep)}

      <Paper
        elevation={8}
        sx={{
          position: 'sticky',
          bottom: 0,
          zIndex: 3,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 2,
          mt: 2,
          p: { xs: 1.25, sm: 1.5 },
          borderRadius: 2,
          border: '1px solid',
          borderColor: 'divider'
        }}
      >
        <Button
          variant="outlined"
          onClick={handleBack}
          startIcon={<BackIcon />}
          disabled={activeStep === 0}
        >
          {t('page.back')}
        </Button>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 } }}>
          <Typography variant="caption" color="text.secondary" sx={{ display: { xs: 'none', sm: 'block' } }}>
            {t('page.stepCaption', { current: activeStep + 1, total: steps.length })}
          </Typography>
          {activeStep === steps.length - 1 ? (
            <Button
              variant="contained"
              onClick={saveQuote}
              startIcon={<SaveIcon />}
              disabled={saving || !validateStep()}
            >
              {saving ? <CircularProgress size={22} color="inherit" /> : t('page.save')}
            </Button>
          ) : (
            <Button
              variant="contained"
              onClick={handleNext}
              endIcon={<NextIcon />}
              disabled={!validateStep()}
            >
              {t('page.next')}
            </Button>
          )}
        </Box>
      </Paper>
    </Box>
  );
}

export default QuoteBuilder;
