import type { CommercialPlan } from "../pulsar/commercialPlan";

export type TenantConfig = {
  slug: string;
  hosts: string[];
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  databaseUrl: string | null;
  brandThemeSlug: string | null;
  mailTenant: string | null;
  resendFromEmail: string | null;
  resendApiKey: string | null;
  publicUrl: string | null;
  paymentGatewaySecretEncryptionKey: string | null;
  whatsappAccessToken: string | null;
  whatsappPhoneNumberId: string | null;
  whatsappClassReminderTemplateName: string | null;
  vapidPublicKey: string | null;
  vapidPrivateKey: string | null;
  vapidContactEmail: string | null;
  googleMapsApiKey: string | null;
  googleMapsMapId: string | null;
  kvRestApiUrl: string | null;
  kvRestApiToken: string | null;
  debugLogin: boolean;
  skipInitialSiteSetup: boolean;
  commercialPlan?: CommercialPlan;
  dailyApiKey?: string | null;
  dailyDomain?: string | null;
  pulsarMailQuota?: number;
  pulsarMailSent?: number;
  dataMode?: "project" | "shared_schema";
  postgresSchema?: string | null;
  gaMeasurementId?: string | null;
};

export type TenantPublicEnv = {
  url: string;
  anonKey: string;
  origin: string | null;
  googleMapsApiKey?: string;
  googleMapsMapId?: string;
  vapidPublicKey?: string;
  debugLogin?: boolean;
  postgresSchema?: string;
};
