import { Toaster } from 'sonner';
import { AppRoutes } from './routes';

export default function App() {
  return (
    <>
      <AppRoutes />
      <Toaster
        position="top-center"
        richColors
        closeButton
        toastOptions={{
          duration: 4000,
          style: {
            fontFamily: 'inherit',
          },
        }}
      />
    </>
  );
}
