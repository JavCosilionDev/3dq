import React, { useContext } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AppBar,
  Toolbar,
  Typography,
  Box,
  IconButton,
  useTheme
} from '@mui/material';
import { Menu as MenuIcon } from '@mui/icons-material';
import SidebarContext from '../../context/SidebarContext';

function TopBar() {
  const location = useLocation();
  const { toggleSidebar } = useContext(SidebarContext);
  const { t } = useTranslation('nav');
  const theme = useTheme();
  
  // Get page title based on current route
  const getPageTitle = () => {
    switch (location.pathname) {
      case '/':
        return t('titles.home');
      case '/quick-cost':
        return t('titles.quickCost');
      case '/quotes':
        return t('titles.quotes');
      case '/quotes/merge':
        return t('titles.mergeQuotes');
      case '/sales':
        return t('titles.sales');
      case '/analytics':
        return t('titles.analytics');
      case '/filaments':
        return t('titles.filaments');
      case '/printers':
        return t('titles.printers');
      case '/hardware':
        return t('titles.hardware');
      case '/settings':
        return t('titles.settings');
      case '/quote/new':
        return t('titles.newQuote');
      default:
        if (location.pathname.endsWith('/document') && location.pathname.startsWith('/quote/')) {
          return t('titles.document');
        }
        if (location.pathname.startsWith('/quote/edit/')) {
          return t('titles.editQuote');
        }
        if (location.pathname.startsWith('/quote/')) {
          return t('titles.quote');
        }
        return t('titles.fallback');
    }
  };

  return (
    <AppBar 
      position="sticky" 
      elevation={0}
      sx={{ 
        backgroundColor: 'background.paper',
        borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
        zIndex: theme.zIndex.drawer + 1 // Ensure AppBar is above drawer
      }}
    >
      <Toolbar>
        <IconButton
          color="inherit"
          aria-label={t('toggleSidebar')}
          edge="start"
          onClick={toggleSidebar}
          sx={{ mr: 2 }}
        >
          <MenuIcon />
        </IconButton>
        <Box sx={{ flexGrow: 1 }}>
          <Typography variant="h6" component="div" noWrap>
            {getPageTitle()}
          </Typography>
        </Box>
      </Toolbar>
    </AppBar>
  );
}

export default TopBar;
