# Enable Google Ads search-volume research

The dashboard can discover deck-related searches and retrieve their estimated worldwide monthly volumes directly from Google Ads. This connection is independent of Smashmaker’s impressions or traffic. Google account approval and permissions must be completed before live data can be collected.

## 1. Identify the advertiser account

Open [Google Ads](https://ads.google.com/) and create or complete a normal advertiser account. Record its **10-digit customer ID**, typically displayed as `123-456-7890`. Configure the application with the digits only.

Use a production advertiser account for live keyword research. Google’s separate test accounts do not establish access to real search-volume data. The integration performs research calls only; it does not create campaigns, change budgets or launch advertising.

## 2. Enable the API in the correct Cloud project

Open [Google Cloud Console](https://console.cloud.google.com/) and select the project that owns the service account already configured through `SEARCH_CONSOLE_CLIENT_EMAIL` and `SEARCH_CONSOLE_PRIVATE_KEY`.

Go to **APIs & Services → Library**, search for **Google Ads API**, and enable it. The Cloud project owning the service account determines API access; enabling the API in a different project will not grant this identity access.

## 3. Obtain access to keyword-planning methods

In Cloud Console, open **Google Ads API → Overview** and inspect the current API access level:

1. Enabling the API starts with **Test** access.
2. Expand **Upgrade access level** and apply for **Explorer** access.
3. Complete **brand verification** for this Cloud project. Google’s [brand-verification guide](https://developers.google.com/google-ads/api/docs/api-policy/brand-verification) starts at **APIs & Services → OAuth consent screen**. Supply the requested app identity, domain and policy information accurately and complete the review. The [public policy setup guide](LEGAL-PAGES.md) lists the application’s Privacy Policy and Terms of Service URLs and the email-routing/review steps required before submitting them.
4. Return to the Google Ads API overview and apply to upgrade to **Basic** access.

**Explorer is insufficient for this feature:** Google lists `KeywordPlanIdeaService` among its restricted services. Basic or appropriately permitted Standard access is needed for `GenerateKeywordIdeas` and `GenerateKeywordHistoricalMetrics`. API access level is separate from the advertiser account’s user permissions.

The current onboarding process uses Cloud-project access levels. Google’s documentation says developer tokens were retired on September 9, 2026; this implementation does not request a developer token or require a manager account for direct access. Some older examples and documentation summaries still mention tokens—follow the current onboarding body and API overview.

Describe the actual deck-demand research use case honestly. Google controls approval. For Standard access, its “Researching keywords and recommendations” permissible-use description is tied to Google Ads campaign creation/management; verify that the approved use covers this application. An access denial cannot be resolved by changing the dashboard alone.

References: [access levels and permissible use](https://developers.google.com/google-ads/api/docs/api-policy/access-levels), [current onboarding/developer-token changes](https://developers.google.com/google-ads/api/docs/api-policy/developer-token).

## 4. Grant the service account advertiser access

Sign in to the **advertiser account** as an administrator:

1. Open **Admin → Access and security → Users**.
2. Click **+** to add a user.
3. Paste the existing service account’s email (`…@….iam.gserviceaccount.com`).
4. Select **Read-only** access and add the account.

This grant is separate from its Search Console permission. The OAuth scope is Google’s `adwords` scope; Google Ads uses the account’s user role to restrict operations rather than providing a separate read-only OAuth scope. [Service-account workflow](https://developers.google.com/google-ads/api/docs/oauth/service-accounts), [access model](https://developers.google.com/google-ads/api/docs/oauth/access-model).

If you grant access through an existing manager account instead, record that manager’s customer ID for the optional login setting. Direct access does not need it.

## 5. Configure the application

In **Vercel → Project → Settings → Environment Variables**, add the following for Production. For local development, add them to `.env.local`.

| Variable | Value |
| --- | --- |
| `GOOGLE_ADS_CUSTOMER_ID` | Advertiser customer ID, without hyphens |
| `GOOGLE_ADS_LOGIN_CUSTOMER_ID` | Optional manager account ID; omit for direct advertiser access |
| `SEARCH_CONSOLE_CLIENT_EMAIL` | Existing service-account email, reused by both Google integrations |
| `SEARCH_CONSOLE_PRIVATE_KEY` | Existing service-account private key, reused by both integrations |

The two existing credential values do not need replacing. They must belong to the Cloud project with the approved Ads API access. Credentials stay server-only. Restart development or redeploy Vercel after changing settings; the server keeps separate cached OAuth clients/tokens for Search Console and Google Ads.

Keep the existing `CRON_SECRET` configured so scheduled collection continues daily at 06:00 UTC.

## 6. Verify collection

Open **Dashboard → Deck research → Refresh**.

- **Setup needed:** required configuration is missing or malformed. Follow the Google Ads card’s message.
- **Partial:** a bounded batch succeeded but more discovery pages or candidates remain. Another Refresh or the daily job resumes progress.
- **Ready:** available data is current for the completed collection cycle.
- **Error / partial with an error message:** investigate the reported access, configuration or quota problem. Previously collected estimates remain available after request failures.

Successful results appear under **Volume estimates available**, with **Google Ads · Worldwide**, the measurement period and an estimated monthly count. Expand a row to inspect monthly history and close variants. Google can group variants into one estimate, which is never added to itself across languages or sources.

## Data and collection limits

Requests use **Google Search only**, all geographical targets, and the English/French/Spanish/Portuguese language settings. Those language settings do not establish the exclusive language of every counted search. No website is sent as a discovery seed.

Discovery returns related keywords and metrics; historical requests measure relevant candidates not already covered by current discovery data. Existing phrase families and native variants are shared with autocomplete. Adult-classified keywords are requested so classification alone does not exclude game wording; normal deck-intent filtering still applies, and Google can continue withholding sensitive or low-volume metrics.

Counts are rounded Google estimates, not raw query logs. Missing or omitted values remain unknown; explicit zeroes remain zero. Measurement dates come from returned months; unavailable months are not filled in. Estimates are cached through the current monthly cycle, with new or unavailable candidates retried at most once per UTC day. A new cycle refreshes existing candidates. If Google has not supplied the latest completed month, that candidate remains eligible for a later daily refresh.

Google Ads gets the first **up to 20 seconds** of the existing 45-second batch. Requests are spaced by at least one second after the previous response. Discovery pages and checked candidates are checkpointed, and access/quota errors stop Ads calls for that batch. Supporting sources retain the remaining budget. All data is stored in the existing research JSON buckets and snapshots; no new database migration is required.

## Troubleshooting

| Problem | Check |
| --- | --- |
| Access denied / HTTP 403 | Basic-or-higher planning access in the service account’s Cloud project, advertiser user permission, correct customer ID, and permitted API use |
| API disabled | Enable Google Ads API in the project that owns this service account |
| Invalid or unavailable customer | Use the normal advertiser ID; set the manager login ID only when accessing through that manager |
| Quota / HTTP 429 | Wait for quota recovery, then retry; collection stops instead of repeatedly calling Ads during the failed batch |
| Unknown volume | Google omitted the query or metrics; this is not zero searches, and the API does not guarantee coverage for every topic |
| No matching deck ideas | Inspect the language/source filters and informational searches; Google may return broad or unrelated suggestions |

Historical methods return approximate monthly measurements, while ideas can already include those measurements. [Google planning documentation](https://developers.google.com/google-ads/api/docs/keyword-planning/overview), [historical metrics](https://developers.google.com/google-ads/api/docs/keyword-planning/generate-historical-metrics).
