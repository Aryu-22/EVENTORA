import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./context/AuthContext.jsx";
import AppRouter from "./routes/AppRouter.jsx";

function App() {
  return (
    <AuthProvider>
      <AppRouter />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: "#152B24",
            color: "#F8FAFC",
            border: "1px solid #1E293B",
            borderRadius: "10px",
            fontSize: "14px",
            fontFamily: "Manrope, system-ui, sans-serif",
          },
          success: {
            iconTheme: {
              primary: "#ED604D",
              secondary: "#152B24",
            },
          },
          error: {
            iconTheme: {
              primary: "#FA7864",
              secondary: "#152B24",
            },
          },
        }}
      />
    </AuthProvider>
  );
}

export default App;
