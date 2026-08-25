import React from 'react'
import ReactDOM from 'react-dom/client'
import { ChakraProvider, extendTheme } from '@chakra-ui/react'
import { BrowserRouter } from 'react-router-dom'
import App from './App'

const theme = extendTheme({
  colors: {
    brand: {
      50: '#e6f7ff',
      100: '#91d5ff',
      200: '#69c0ff',
      300: '#40a9ff',
      400: '#1890ff',
      500: '#096dd9',
      600: '#0050b3',
      700: '#003a8c',
      800: '#002766',
      900: '#001529',
    },
  },
  styles: {
    global: {
      body: {
        bg: 'gray.50',
      },
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ChakraProvider theme={theme}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </ChakraProvider>
  </React.StrictMode>,
)
