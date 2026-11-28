// Team management: create/delete/update staff accounts (CEO only, via service role)
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const body = await req.json();
    const action = body.action || "create";

    // action: "create" | "delete" | "set_password"
    if (action === "delete") {
      const { userId } = body;
      if (!userId) {
        return new Response(JSON.stringify({ error: "userId required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // Delete profile row first (cascade), then auth user
      await adminClient.from("profiles").delete().eq("id", userId);
      await adminClient.from("staff_profiles").delete().eq("id", userId);
      const { error } = await adminClient.auth.admin.deleteUser(userId);
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "set_password") {
      const { userId, password } = body;
      if (!userId || !password) {
        return new Response(JSON.stringify({ error: "userId and password required" }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { error } = await adminClient.auth.admin.updateUserById(userId, { password });
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Default: create a new user
    const { email, password, fullName, role } = body;
    if (!email || !password || !fullName) {
      return new Response(JSON.stringify({ error: "email, password, fullName required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Check if user already exists
    const { data: existing } = await adminClient.auth.admin.listUsers();
    const found = existing.users.find((x: { email?: string }) => x.email === email);

    if (found) {
      // Update password and metadata
      const { error: updateError } = await adminClient.auth.admin.updateUserById(found.id, {
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });
      if (updateError) {
        return new Response(JSON.stringify({ error: updateError.message }), {
          status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      // Upsert profile
      await adminClient.from("profiles").upsert({
        id: found.id,
        email,
        full_name: fullName,
        role: role || "agent",
      });
      await adminClient.from("staff_profiles").upsert({
        id: found.id,
        email,
        full_name: fullName,
        role: role === "owner" || role === "ceo" ? "ceo" : "staff",
        is_active: true,
      });
      return new Response(JSON.stringify({ userId: found.id, status: "updated" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: newUser, error: createError } = await adminClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName },
    });
    if (createError) {
      return new Response(JSON.stringify({ error: createError.message }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    await adminClient.from("profiles").upsert({
      id: newUser.user.id,
      email,
      full_name: fullName,
      role: role || "agent",
    });
    await adminClient.from("staff_profiles").upsert({
      id: newUser.user.id,
      email,
      full_name: fullName,
      role: role === "owner" || role === "ceo" ? "ceo" : "staff",
      is_active: true,
    });

    return new Response(JSON.stringify({ userId: newUser.user.id, status: "created" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
