import '@ant-design/v5-patch-for-react-19';
import AuthPage from './pages/AuthPage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Layout } from 'antd';

const queryClient = new QueryClient()

const {Content} = Layout

function App() {

  return <QueryClientProvider client={queryClient}>
    <Content style={{height: '100svh', backgroundColor: '#F5F5F5'}}>
      <AuthPage />
    </Content>
  </QueryClientProvider>
}

export default App
