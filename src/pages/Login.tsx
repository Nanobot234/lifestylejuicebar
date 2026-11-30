
import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import Layout from "@/components/Layout";
import EmailLoginForm from "@/components/EmailLoginForm";
import PhoneLoginForm from "@/components/PhoneLoginForm";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";

const Login = () => {
  const navigate = useNavigate();
  const { isAuthenticated, isBusinessOwner, currentUser, isLoading } = useAuth();
  const [redirecting, setRedirecting] = useState(false);
  const [searchParams] = useSearchParams();
  // Where to return after sign-in (e.g. a pending connection approval); "/" means none.
  const next = oauthReturnPath(searchParams.get("next"));

  useEffect(() => {
    console.log("Login page: auth state", { isAuthenticated, isBusinessOwner, currentUser, isLoading });
    
    if (isAuthenticated && !redirecting && !isLoading) {
      setRedirecting(true);
      if (next !== "/") {
        navigate(next, { replace: true });
      } else if (isBusinessOwner) {
        console.log("Redirecting business owner to dashboard");
        toast.success("Welcome to your business dashboard!");
        navigate("/business-dashboard");
      } else {
        console.log("Redirecting customer to dashboard", currentUser);
        toast.success("Welcome back!");
        navigate("/my-orders");
      }
    }
  }, [isAuthenticated, isBusinessOwner, navigate, currentUser, isLoading, redirecting, next]);

  return (
    <Layout>
      <div className="container mx-auto px-4 py-12">
        <div className="max-w-md mx-auto bg-white rounded-xl shadow-md p-8">
          <h1 className="text-2xl font-bold mb-6 text-center">Sign in</h1>
          <Tabs defaultValue="email" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-4">
              <TabsTrigger value="email">Email</TabsTrigger>
              <TabsTrigger value="phone">Phone</TabsTrigger>
            </TabsList>
            <TabsContent value="email">
              <EmailLoginForm />
            </TabsContent>
            <TabsContent value="phone">
              <PhoneLoginForm />
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </Layout>
  );
};

export default Login;
