import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const { username, pin } = await req.json();

    if (!username || typeof username !== 'string' || !pin || typeof pin !== 'string') {
      return new Response(
        JSON.stringify({ success: false, error: 'Username and PIN are required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { autoRefreshToken: false, persistSession: false } }
    );

    const { data: result, error: verifyError } = await supabaseAdmin.rpc(
      'verify_child_login',
      { p_username: username, p_pin: pin }
    );

    if (verifyError) {
      throw new Error(verifyError.message);
    }

    if (!result?.valid) {
      return new Response(
        JSON.stringify({
          success: false,
          locked: result?.locked ?? false,
          message: result?.message ?? 'Invalid username or PIN',
        }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: signInData, error: signInError } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email: `child_${result.child_profile_id}@firstsavvy.internal`,
    });

    if (signInError || !signInData?.properties) {
      throw new Error('Child account is not available. Please contact your parent.');
    }

    const { data: sessionData, error: sessionError } = await supabaseAdmin.auth.verifyOtp({
      type: 'magiclink',
      token: signInData.properties.email_otp,
      email: `child_${result.child_profile_id}@firstsavvy.internal`,
    });

    if (sessionError || !sessionData?.session) {
      throw new Error('Failed to start the session. Please try again.');
    }

    return new Response(
      JSON.stringify({
        success: true,
        session: sessionData.session,
        user: sessionData.user,
        childProfileId: result.child_profile_id,
        displayName: result.display_name,
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ success: false, error: error.message || 'Sign-in failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
