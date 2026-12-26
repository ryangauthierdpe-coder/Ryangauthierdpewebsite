import { RouterProvider, type RouterProviderProps } from 'react-router';

export default function App({ router }: Pick<RouterProviderProps, 'router'>) {
  return <RouterProvider router={router} />;
}
