import { supabase } from "@/lib/supabase";
import { getSupabaseRedirectUrl, navigateToRoute } from "@/lib/supabaseRedirect";

const MANAGEMENT_TOKEN = "supabase_mfa_management";

export class MfaError extends Error {
  constructor(message, status, retryAfter) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }

  get mustSignInAgain() {
    return this.status === 401;
  }
}

function throwIfError(error) {
  if (!error) return;
  throw new MfaError(error.message || "Supabase authentication failed.", error.status || 400);
}

function factorType(method) {
  return method === "sms" ? "phone" : "totp";
}

function methodsFor(factors) {
  const methods = [];
  if (factors.some((factor) => factor.factor_type === "totp" || factor.type === "totp")) methods.push("totp");
  if (factors.some((factor) => factor.factor_type === "phone" || factor.type === "phone")) methods.push("sms");
  return methods;
}

function challengeFromFactors(factors, manage = false) {
  const verified = factors.filter((factor) => factor.status === "verified");
  return {
    next_step: verified.length ? "verify" : "enroll",
    mfa_methods: methodsFor(verified).length ? methodsFor(verified) : ["totp", "sms"],
    factors: verified,
    phone_hint: verified.find((factor) => (factor.factor_type || factor.type) === "phone")?.phone || "",
    manage,
  };
}

async function signedInMfaState(manage = false) {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  throwIfError(sessionError);
  if (!sessionData.session) return null;

  const { data: assurance, error: assuranceError } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  throwIfError(assuranceError);
  if (assurance.currentLevel === "aal2" || assurance.nextLevel !== "aal2") {
    return { access_token: sessionData.session.access_token };
  }

  const { data: factorData, error: factorError } = await supabase.auth.mfa.listFactors();
  throwIfError(factorError);
  return challengeFromFactors(factorData.all || [], manage);
}

/** Re-authenticate with Supabase and report whether an AAL2 challenge is needed. */
export async function loginWithMfa(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  throwIfError(error);
  return signedInMfaState(false);
}

export async function continueMfa(_result, returnTo) {
  const destination = `/mfa?returnTo=${encodeURIComponent(returnTo || "/")}`;
  window.location.assign(getSupabaseRedirectUrl(destination));
}

/** One factor-management flow backed by Supabase Auth MFA. */
export function mfaSession(challenge = {}) {
  let factors = challenge.factors || [];
  let pendingFactorId = "";
  let pendingChallengeId = "";
  let pendingPhoneFactorId = "";

  const factorFor = (method) => {
    const type = factorType(method);
    return factors.find((factor) => (factor.factor_type || factor.type) === type && factor.status === "verified");
  };

  const challengeFactor = async (factorId) => {
    const { data, error } = await supabase.auth.mfa.challenge({ factorId });
    throwIfError(error);
    pendingFactorId = factorId;
    pendingChallengeId = data.id;
    return data;
  };

  const verifyFactor = async (factorId, challengeId, code) => {
    const { data, error } = await supabase.auth.mfa.verify({ factorId, challengeId, code });
    throwIfError(error);
    return {
      ...data,
      ...(challenge.manage ? { mfa_management_token: MANAGEMENT_TOKEN } : {}),
    };
  };

  const verifiedResult = async (factorId, code) => {
    const challengeData = await challengeFactor(factorId);
    return verifyFactor(factorId, challengeData.id, code);
  };

  return {
    async verify(code, method) {
      const factor = factorFor(method);
      if (!factor) throw new MfaError("That verification method is not enabled.", 400);
      if (method === "totp") return verifiedResult(factor.id, code);
      if (pendingFactorId !== factor.id || !pendingChallengeId) {
        await challengeFactor(factor.id);
      }
      return verifyFactor(factor.id, pendingChallengeId, code);
    },

    async sendSignInCode() {
      const factor = factorFor("sms");
      if (!factor) throw new MfaError("No phone verification method is enabled.", 400);
      return challengeFactor(factor.id);
    },

    async setupAuthenticator() {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Rise-Up Bible Church",
      });
      throwIfError(error);
      pendingFactorId = data.id;
      return {
        factor_id: data.id,
        qr_code: data.totp.qr_code,
        secret_formatted: data.totp.secret,
        uri: data.totp.uri,
      };
    },

    async confirmAuthenticator(code) {
      if (!pendingFactorId) throw new MfaError("Start authenticator setup again.", 400);
      return verifiedResult(pendingFactorId, code);
    },

    async sendPhoneCode(phoneNumber) {
      if (!pendingPhoneFactorId) {
        const { data, error } = await supabase.auth.mfa.enroll({
          factorType: "phone",
          friendlyName: "Rise-Up Bible Church",
          phone: phoneNumber,
        });
        throwIfError(error);
        pendingPhoneFactorId = data.id;
      }
      return challengeFactor(pendingPhoneFactorId);
    },

    async confirmPhone(code) {
      if (!pendingFactorId || !pendingChallengeId) {
        if (!pendingPhoneFactorId) throw new MfaError("Send a verification code first.", 400);
        await challengeFactor(pendingPhoneFactorId);
      }
      return verifyFactor(pendingFactorId, pendingChallengeId, code);
    },

    async status() {
      const { data, error } = await supabase.auth.mfa.listFactors();
      throwIfError(error);
      factors = data.all || [];
      const verified = factors.filter((factor) => factor.status === "verified");
      const phone = verified.find((factor) => (factor.factor_type || factor.type) === "phone");
      return { methods: methodsFor(verified), phone_hint: phone?.phone || "" };
    },

    async sendProofCode() {
      const factor = factorFor("sms");
      if (!factor) return { ok: true };
      return challengeFactor(factor.id);
    },

    async removeMethod(method, code) {
      const factor = factorFor(method);
      if (!factor) throw new MfaError("That verification method is not enabled.", 400);
      if (pendingFactorId !== factor.id || !pendingChallengeId) {
        await challengeFactor(factor.id);
      }
      await verifyFactor(factor.id, pendingChallengeId, code);
      const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
      throwIfError(error);
      factors = factors.filter((candidate) => candidate.id !== factor.id);
      return { ok: true };
    },

    forgetDevices: async () => ({ ok: true }),
  };
}

/** The Supabase client stores the PKCE callback session; resume any required AAL2 step. */
export async function resumeMfa() {
  const hashRoute = window.location.hash.slice(1);
  const routeSearch = hashRoute.includes("?") ? hashRoute.slice(hashRoute.indexOf("?") + 1) : "";
  const manage = new URLSearchParams(routeSearch).get("manage") === "1";
  const state = await signedInMfaState(manage);
  if (!manage || !state?.access_token) return state;

  const { data, error } = await supabase.auth.mfa.listFactors();
  throwIfError(error);
  return { ...challengeFromFactors(data.all || [], true), alreadyVerified: true };
}

export function signInToManageMfa(email, password) {
  return (async () => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    throwIfError(error);
    const state = await signedInMfaState(true);
    if (state?.access_token) {
      const { data: factors, error: factorError } = await supabase.auth.mfa.listFactors();
      throwIfError(factorError);
      if ((factors.all || []).some((factor) => factor.status === "verified")) {
        return { ...challengeFromFactors(factors.all, true), alreadyVerified: true };
      }
      return challengeFromFactors(factors.all || [], true);
    }
    return state;
  })();
}

export async function loadSignInOptions() {
  return {
    name: "Rise-Up Bible Church",
    auth_config: {
      enable_username_password: true,
      enable_google_login: true,
      enable_microsoft_login: false,
      enable_facebook_login: false,
      enable_apple_login: false,
      enable_sso_login: false,
      use_workspace_sso: false,
    },
  };
}

export async function signInWithProvider(provider, returnTo, { manage = false } = {}) {
  if (provider === "sso") throw new Error("Enterprise SSO is not configured in Supabase.");
  const providers = { microsoft: "azure" };
  const params = new URLSearchParams({ returnTo: returnTo || "/" });
  if (manage) params.set("manage", "1");

  const { error } = await supabase.auth.signInWithOAuth({
    provider: providers[provider] || provider,
    options: { redirectTo: getSupabaseRedirectUrl(`/mfa?${params}`) },
  });
  throwIfError(error);
}

export function finishSignIn(_accessToken, returnTo) {
  navigateToRoute(returnTo || "/", true);
}
