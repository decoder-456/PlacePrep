import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 10, // 10 minutes
      retry: 2,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 1,
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#1E2535',
            color: '#CDD9F0',
            border: '1px solid #252D3D',
            borderRadius: '12px',
            fontFamily: 'Inter, sans-serif',
            fontSize: '13px',
            boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
          },
          success: {
            iconTheme: { primary: '#1EAA5C', secondary: '#0D1117' },
          },
          error: {
            iconTheme: { primary: '#E03C3C', secondary: '#0D1117' },
          },
        }}
      />
    </QueryClientProvider>
  </React.StrictMode>
);
