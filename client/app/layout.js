import './globals.css';
import { AuthProvider } from '../components/AuthProvider.js';

export const metadata = {
  title: 'AI Code Fix Agent',
  description: 'Understand, fix, and improve code with an AI coding assistant.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
