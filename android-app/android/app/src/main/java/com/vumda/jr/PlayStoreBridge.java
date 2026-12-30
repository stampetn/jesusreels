package com.vumda.jr;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.annotation.NonNull;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.google.android.play.core.review.ReviewInfo;
import com.google.android.play.core.review.ReviewManager;
import com.google.android.play.core.review.ReviewManagerFactory;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Phase 3 (v1.0.16): Google Play In-App Review (JRPlayReview) + Optional "Pay It Forward" Google Play Billing v7 (JRPlayBillingNative).
 * 100% optional, zero paywalls, zero external payment links.
 */
public class PlayStoreBridge implements PurchasesUpdatedListener {

    public static final List<String> INAPP_SKUS = Arrays.asList(
            "jr_pif_199", "jr_pif_499", "jr_pif_999", "jr_pif_2499",
            "jr_pif_4999", "jr_pif_9999", "jr_pif_24999", "jr_pif_49999", "jr_pif_99999"
    );
    public static final List<String> SUBS_SKUS = Arrays.asList(
            "jr_sup_199", "jr_sup_999", "jr_sup_2499", "jr_sup_4999",
            "jr_sup_9999", "jr_sup_24999", "jr_sup_49999", "jr_sup_99999"
    );

    private final Activity activity;
    private final WebView webView;
    private final BillingClient billingClient;
    private final Map<String, ProductDetails> detailsCache = new ConcurrentHashMap<>();
    private volatile String pendingPurchaseCb = null;
    private volatile String pendingPurchaseSku = null;
    private volatile String pendingPurchaseType = null;

    public PlayStoreBridge(Activity activity, WebView webView) {
        this.activity = activity;
        this.webView = webView;
        this.billingClient = BillingClient.newBuilder(activity)
                .setListener(this)
                .enablePendingPurchases(
                        PendingPurchasesParams.newBuilder()
                                .enableOneTimeProducts()
                                .enablePrepaidPlans()
                                .build()
                )
                .build();
    }

    public ReviewJs reviewJs() {
        return new ReviewJs();
    }

    public BillingJs billingJs() {
        return new BillingJs();
    }

    public void destroy() {
        try {
            if (billingClient.isReady()) billingClient.endConnection();
        } catch (Exception ignored) {}
    }

    /** window.JRPlayReview */
    public class ReviewJs {
        @JavascriptInterface
        public void requestReview() {
            activity.runOnUiThread(() -> {
                try {
                    ReviewManager manager = ReviewManagerFactory.create(activity);
                    manager.requestReviewFlow().addOnCompleteListener(task -> {
                        if (task.isSuccessful()) {
                            ReviewInfo reviewInfo = task.getResult();
                            if (reviewInfo != null) {
                                manager.launchReviewFlow(activity, reviewInfo);
                            }
                        }
                    });
                } catch (Exception ignored) {}
            });
        }

        /** Play 1.0.19: manual "Rate JesusReels" opens the Play Store listing directly (In-App Review shows nothing on testing tracks). */
        @JavascriptInterface
        public void openPlayStoreListing() {
            activity.runOnUiThread(() -> {
                String pkg = activity.getPackageName();
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg));
                    i.setPackage("com.android.vending");
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    activity.startActivity(i);
                } catch (Exception e) {
                    try {
                        Intent w = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=" + pkg));
                        w.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        activity.startActivity(w);
                    } catch (Exception ignored) {}
                }
            });
        }
    }

    /** window.JRPlayBillingNative */
    public class BillingJs {
        @JavascriptInterface
        public boolean isAvailable() {
            return true;
        }

        @JavascriptInterface
        public void queryProducts(String callbackId) {
            ensureConnected(() -> {
                JSONArray out = new JSONArray();
                queryType(BillingClient.ProductType.INAPP, INAPP_SKUS, out, () ->
                        queryType(BillingClient.ProductType.SUBS, SUBS_SKUS, out, () -> {
                            try {
                                JSONObject res = new JSONObject();
                                res.put("ok", true);
                                res.put("products", out);
                                resolveJs(callbackId, res);
                            } catch (Exception e) {
                                resolveError(callbackId, "json_error");
                            }
                        })
                );
            }, () -> resolveError(callbackId, "billing_unavailable"));
        }

        @JavascriptInterface
        public void purchase(String productId, String type, String callbackId) {
            final String pType = "subs".equalsIgnoreCase(type)
                    ? BillingClient.ProductType.SUBS
                    : BillingClient.ProductType.INAPP;
            ensureConnected(() -> {
                ProductDetails cached = detailsCache.get(productId);
                if (cached != null) {
                    launchFlow(cached, pType, callbackId);
                    return;
                }
                List<QueryProductDetailsParams.Product> prodList = Collections.singletonList(
                        QueryProductDetailsParams.Product.newBuilder()
                                .setProductId(productId)
                                .setProductType(pType)
                                .build()
                );
                QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                        .setProductList(prodList)
                        .build();
                billingClient.queryProductDetailsAsync(params, (result, detailsResult) -> {
                    List<ProductDetails> detailsList = detailsResult != null ? detailsResult.getProductDetailsList() : null;
                    if (result.getResponseCode() == BillingClient.BillingResponseCode.OK
                            && detailsList != null && !detailsList.isEmpty()) {
                        ProductDetails pd = detailsList.get(0);
                        detailsCache.put(pd.getProductId(), pd);
                        launchFlow(pd, pType, callbackId);
                    } else {
                        resolveError(callbackId, "product_not_found");
                    }
                });
            }, () -> resolveError(callbackId, "billing_unavailable"));
        }

        @JavascriptInterface
        public void openSubscriptions() {
            activity.runOnUiThread(() -> {
                String pkg = activity.getPackageName();
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/account/subscriptions?package=" + pkg));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    activity.startActivity(i);
                } catch (Exception ignored) {}
            });
        }

        @JavascriptInterface
        public void restorePurchases(String callbackId) {
            ensureConnected(() -> {
                JSONArray found = new JSONArray();
                QueryPurchasesParams subsParams = QueryPurchasesParams.newBuilder()
                        .setProductType(BillingClient.ProductType.SUBS).build();
                billingClient.queryPurchasesAsync(subsParams, (r1, p1) -> {
                    if (r1.getResponseCode() == BillingClient.BillingResponseCode.OK && p1 != null) {
                        for (Purchase p : p1) {
                            if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                                for (String pid : p.getProducts()) found.put(pid);
                            }
                        }
                    }
                    QueryPurchasesParams inappParams = QueryPurchasesParams.newBuilder()
                            .setProductType(BillingClient.ProductType.INAPP).build();
                    billingClient.queryPurchasesAsync(inappParams, (r2, p2) -> {
                        if (r2.getResponseCode() == BillingClient.BillingResponseCode.OK && p2 != null) {
                            for (Purchase p : p2) {
                                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                                    for (String pid : p.getProducts()) found.put(pid);
                                }
                            }
                        }
                        try {
                            JSONObject res = new JSONObject();
                            res.put("ok", true);
                            res.put("active", found.length() > 0);
                            res.put("products", found);
                            resolveJs(callbackId, res);
                        } catch (Exception e) {
                            resolveError(callbackId, "json_error");
                        }
                    });
                });
            }, () -> resolveError(callbackId, "billing_unavailable"));
        }
    }

    private void ensureConnected(Runnable onReady, Runnable onFail) {
        if (billingClient.isReady()) {
            onReady.run();
            return;
        }
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult result) {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    onReady.run();
                } else {
                    onFail.run();
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                // Reconnects on next call
            }
        });
    }

    private void queryType(String productType, List<String> skus, JSONArray out, Runnable next) {
        List<QueryProductDetailsParams.Product> list = new ArrayList<>();
        for (String sku : skus) {
            list.add(QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(sku)
                    .setProductType(productType)
                    .build());
        }
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                .setProductList(list).build();
        billingClient.queryProductDetailsAsync(params, (result, detailsResult) -> {
            List<ProductDetails> detailsList = detailsResult != null ? detailsResult.getProductDetailsList() : null;
            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && detailsList != null) {
                for (ProductDetails pd : detailsList) {
                    detailsCache.put(pd.getProductId(), pd);
                    try {
                        JSONObject o = new JSONObject();
                        o.put("productId", pd.getProductId());
                        o.put("type", productType);
                        o.put("title", pd.getTitle());
                        String price = "";
                        if (BillingClient.ProductType.INAPP.equals(productType)
                                && pd.getOneTimePurchaseOfferDetails() != null) {
                            price = pd.getOneTimePurchaseOfferDetails().getFormattedPrice();
                        } else if (BillingClient.ProductType.SUBS.equals(productType)
                                && pd.getSubscriptionOfferDetails() != null
                                && !pd.getSubscriptionOfferDetails().isEmpty()) {
                            ProductDetails.SubscriptionOfferDetails offer = pd.getSubscriptionOfferDetails().get(0);
                            if (offer.getPricingPhases() != null
                                    && !offer.getPricingPhases().getPricingPhaseList().isEmpty()) {
                                price = offer.getPricingPhases().getPricingPhaseList().get(0).getFormattedPrice() + "/mo";
                            }
                        }
                        o.put("formattedPrice", price);
                        out.put(o);
                    } catch (Exception ignored) {}
                }
            }
            next.run();
        });
    }

    private void launchFlow(ProductDetails pd, String pType, String callbackId) {
        activity.runOnUiThread(() -> {
            try {
                BillingFlowParams.ProductDetailsParams.Builder pdBuilder =
                        BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(pd);
                if (BillingClient.ProductType.SUBS.equals(pType)
                        && pd.getSubscriptionOfferDetails() != null
                        && !pd.getSubscriptionOfferDetails().isEmpty()) {
                    pdBuilder.setOfferToken(pd.getSubscriptionOfferDetails().get(0).getOfferToken());
                }
                BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                        .setProductDetailsParamsList(Collections.singletonList(pdBuilder.build()))
                        .build();
                pendingPurchaseCb = callbackId;
                pendingPurchaseSku = pd.getProductId();
                pendingPurchaseType = pType;
                BillingResult br = billingClient.launchBillingFlow(activity, flowParams);
                if (br.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                    String cb = pendingPurchaseCb;
                    pendingPurchaseCb = null;
                    resolveError(cb, "launch_failed");
                }
            } catch (Exception e) {
                pendingPurchaseCb = null;
                resolveError(callbackId, "launch_exception");
            }
        });
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult result, List<Purchase> purchases) {
        final String cb = pendingPurchaseCb;
        final String sku = pendingPurchaseSku;
        final String pType = pendingPurchaseType;
        pendingPurchaseCb = null;
        if (result.getResponseCode() == BillingClient.BillingResponseCode.USER_CANCELED) {
            try {
                JSONObject o = new JSONObject();
                o.put("ok", false);
                o.put("canceled", true);
                resolveJs(cb, o);
            } catch (Exception ignored) {}
            return;
        }
        if (result.getResponseCode() != BillingClient.BillingResponseCode.OK || purchases == null || purchases.isEmpty()) {
            resolveError(cb, "purchase_failed_" + result.getResponseCode());
            return;
        }
        for (Purchase purchase : purchases) {
            if (purchase.getPurchaseState() != Purchase.PurchaseState.PURCHASED) continue;
            final String purchasedSku = !purchase.getProducts().isEmpty() ? purchase.getProducts().get(0) : sku;
            final boolean isInApp = BillingClient.ProductType.INAPP.equals(pType)
                    || (purchasedSku != null && purchasedSku.startsWith("jr_gift_"));
            if (isInApp) {
                ConsumeParams cp = ConsumeParams.newBuilder()
                        .setPurchaseToken(purchase.getPurchaseToken()).build();
                billingClient.consumeAsync(cp, (cr, token) -> {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("ok", cr.getResponseCode() == BillingClient.BillingResponseCode.OK);
                        o.put("productId", purchasedSku);
                        o.put("tier", "gift");
                        resolveJs(cb, o);
                    } catch (Exception ignored) {}
                });
            } else if (!purchase.isAcknowledged()) {
                AcknowledgePurchaseParams ap = AcknowledgePurchaseParams.newBuilder()
                        .setPurchaseToken(purchase.getPurchaseToken()).build();
                billingClient.acknowledgePurchase(ap, ar -> {
                    try {
                        JSONObject o = new JSONObject();
                        o.put("ok", ar.getResponseCode() == BillingClient.BillingResponseCode.OK);
                        o.put("productId", purchasedSku);
                        o.put("tier", "monthly");
                        resolveJs(cb, o);
                    } catch (Exception ignored) {}
                });
            } else {
                try {
                    JSONObject o = new JSONObject();
                    o.put("ok", true);
                    o.put("productId", purchasedSku);
                    o.put("tier", "monthly");
                    resolveJs(cb, o);
                } catch (Exception ignored) {}
            }
        }
    }

    private void resolveError(String callbackId, String error) {
        if (callbackId == null) return;
        try {
            JSONObject o = new JSONObject();
            o.put("ok", false);
            o.put("error", error);
            resolveJs(callbackId, o);
        } catch (Exception ignored) {}
    }

    private void resolveJs(String callbackId, JSONObject payload) {
        if (callbackId == null || webView == null) return;
        final String jsPayload = JSONObject.quote(payload.toString());
        final String jsId = JSONObject.quote(callbackId);
        webView.post(() -> webView.evaluateJavascript(
                "window.__jrBillingCb&&window.__jrBillingCb(" + jsId + "," + jsPayload + ")", null));
    }
}
