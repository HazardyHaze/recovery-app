<#ftl output_format="HTML">
<#--
  Collection portal login page for Keycloak 11.
  The app's /signin page (src/components/layout/auth-page.tsx) as a Keycloak
  template, built on the same structure as the recovery-app theme that already
  runs on this realm - so it only uses what Keycloak 11 provides:
  url.loginAction, url.resourcesPath, url.loginRestartFlowUrl,
  url.loginResetCredentialsUrl, login.username, realm.*, message.*, auth.*.

  Standalone template: it does NOT use the parent theme's registrationLayout
  macro, so the markup below is the whole page. HTML output format, so every
  ${...} is escaped - Keycloak's messages included.
-->
<#assign attemptedUsername = (login.username)!''>
<#assign selectedCredential = (auth.selectedCredential)!''>
<#assign usernameLabel><#if !realm.loginWithEmailAllowed>${msg("username")}<#elseif !realm.registrationEmailAsUsername>${msg("usernameOrEmail")}<#else>${msg("email")}</#if></#assign>
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <meta name="robots" content="noindex, nofollow">
    <title>${msg("loginTitle", (realm.displayName!''))}</title>
    <link rel="stylesheet" href="${url.resourcesPath}/css/login.css">
</head>
<body>
<main class="page">
    <#-- Brand panel: hidden below 1024px, same as the app's lg: breakpoint. -->
    <aside class="brand">
        <div class="brand-fade" aria-hidden="true"></div>
        <#include "logo.ftl">

        <blockquote class="quote">
            <p>&ldquo;A banker is a fellow who lends you his umbrella when the sun is shining, but wants it back the minute it begins to rain.&rdquo;</p>
            <footer>~ Mark Twain</footer>
        </blockquote>

        <#-- Floating paths: the app's curve formula (floating-paths.tsx), two
             mirrored passes of 36 strokes, drawn here on the server rather than
             by script. pathLength="1" normalises every path so one set of CSS
             keyframes animates dash length and offset for all of them. -->
        <div class="paths" aria-hidden="true">
            <#list [1, -1] as position>
                <svg class="paths-svg" viewBox="0 0 696 316" fill="none">
                    <#list 0..35 as i>
                        <#assign baseOpacity = ((0.1 + i * 0.03) < 1)?then(0.1 + i * 0.03, 1)>
                        <path
                            pathLength="1"
                            d="M-${(380 - i * 5 * position)?c} -${(189 + i * 6)?c}C-${(380 - i * 5 * position)?c} -${(189 + i * 6)?c} -${(312 - i * 5 * position)?c} ${(216 - i * 6)?c} ${(152 - i * 5 * position)?c} ${(343 - i * 6)?c}C${(616 - i * 5 * position)?c} ${(470 - i * 6)?c} ${(684 - i * 5 * position)?c} ${(875 - i * 6)?c} ${(684 - i * 5 * position)?c} ${(875 - i * 6)?c}"
                            stroke="currentColor"
                            stroke-width="${(0.5 + i * 0.03)?c}"
                            style="--op-low:${(baseOpacity * 0.3)?c};--op-high:${(baseOpacity * 0.6)?c};animation-duration:${(20 + ((i * 37) % 100) / 10)?c}s"
                        />
                    </#list>
                </svg>
            </#list>
        </div>
    </aside>

    <#-- Form panel -->
    <section class="form-side">
        <div class="shades" aria-hidden="true"><span></span><span></span></div>

        <div class="form-wrap">
            <div class="mobile-logo"><#include "logo.ftl"></div>

            <div class="headings">
                <h1>${msg("doLogIn")}</h1>
                <p class="subtitle">Welcome back! Let&rsquo;s get you signed in</p>
            </div>

            <#-- Keycloak's own message: wrong password, account locked, session expired, ... -->
            <#if message?? && message.summary?has_content>
                <p class="alert alert-${(message.type)!'error'}" role="alert">${message.summary}</p>
            </#if>

            <#-- Re-authentication: Keycloak already knows who is logging in. -->
            <#if auth?? && auth.showUsername?? && auth.showUsername() && !(auth.showResetCredentials?? && auth.showResetCredentials())>
                <div class="attempted">
                    <span class="attempted-name">${(auth.attemptedUsername)!''}</span>
                    <a href="${url.loginRestartFlowUrl}">${msg("restartLoginTooltip")}</a>
                </div>
            </#if>

            <#if realm.password>
                <form id="kc-form-login" class="form" action="${url.loginAction}" method="post">
                    <div class="field">
                        <label for="username">${usernameLabel}</label>
                        <input
                            id="username"
                            name="username"
                            type="text"
                            value="${attemptedUsername}"
                            autocomplete="username"
                            autofocus
                            required
                        >
                    </div>

                    <div class="field">
                        <label for="password">${msg("password")}</label>
                        <div class="password-wrap">
                            <input
                                id="password"
                                name="password"
                                type="password"
                                autocomplete="current-password"
                                required
                            >
                            <button
                                type="button"
                                id="toggle-password"
                                class="toggle"
                                aria-controls="password"
                                aria-label="Show password"
                            >
                                <svg class="icon icon-eye" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                    <path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" />
                                    <circle cx="12" cy="12" r="3" />
                                    <line class="eye-slash" x1="3" y1="3" x2="21" y2="21" />
                                </svg>
                            </button>
                        </div>
                        <#-- Only when the realm allows resetting a password; the app's page has no link. -->
                        <#if realm.resetPasswordAllowed>
                            <a class="forgot" href="${url.loginResetCredentialsUrl}">${msg("doForgotPassword")}</a>
                        </#if>
                    </div>

                    <input type="hidden" id="id-hidden-input" name="credentialId" <#if selectedCredential?has_content>value="${selectedCredential}"</#if>>

                    <button class="submit" id="kc-login" name="login" type="submit">
                        <svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                            <polyline points="10 17 15 12 10 7" />
                            <line x1="15" y1="12" x2="3" y2="12" />
                        </svg>
                        <span>${msg("doLogIn")}</span>
                    </button>
                </form>
            </#if>
        </div>
    </section>
</main>

<script>
    (function () {
        var toggle = document.getElementById("toggle-password");
        var password = document.getElementById("password");
        if (!toggle || !password) return;

        toggle.addEventListener("click", function () {
            var revealed = password.type === "text";
            password.type = revealed ? "password" : "text";
            toggle.setAttribute("aria-label", revealed ? "Show password" : "Hide password");
            // The slash across the eye marks the "hidden" state, like the app's icon swap.
            toggle.classList.toggle("is-revealed", !revealed);
            password.focus();
        });

        // Submitting takes a moment; stop double submits the way the app does.
        var form = document.getElementById("kc-form-login");
        var submit = document.getElementById("kc-login");
        if (form && submit) {
            form.addEventListener("submit", function () {
                submit.disabled = true;
                submit.classList.add("is-busy");
            });
        }
    })();
</script>
</body>
</html>
