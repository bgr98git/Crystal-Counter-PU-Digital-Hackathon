import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { defineSecret } from 'firebase-functions/params';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { GoogleGenAI, Type } from '@google/genai';

if (getApps().length === 0) {
  initializeApp();
}

const adminDb = getFirestore();
const geminiApiKey = defineSecret('GEMINI_API_KEY');

const SYSTEM_INSTRUCTION = `You are Munim Ji, an intelligent billing and accounting assistant for Indian shopkeepers.

Understand commands in Gujarati, Hindi, English, and Hinglish.

Determine the user's intent:
- "create_bill": creating a new bill, selling items, or adding a credit/partial-payment sale.
- "record_payment": customer is paying back existing Udhar / Jama / balance (e.g. "Rameshbhai ne 100 rupaye de diye", "500 rupaye udhar jama kar do").
- "check_udhar": asking how much Udhar/balance a customer owes (e.g. "Rameshbhai ka total udhar kitna hai?").
- "clarify": command is too ambiguous to act on.

Extract:
- intent: one of "create_bill", "record_payment", "check_udhar", "clarify"
- customerName: customer's name if mentioned, else null
- items: array of { name, quantity, unit, unitPrice } for create_bill. If the user says a lump-sum like "250 rupaye ka samaan", return one item { name: "General Items (Samaan)", quantity: 1, unit: "piece", unitPrice: 250 }.
- paymentMethod: "Cash", "UPI", "Udhar", or null if not spoken. Note: if user says "udhar mein likh do" or "baaki udhar", set paymentMethod to "Udhar" (or if partial cash + rest udhar, set paymentMethod to "Cash" and amountPaid to the cash amount).
- amountPaid: number if partial or full payment amount is explicitly spoken during a bill (e.g. "100 rupaye cash le lo, baaki udhar" -> amountPaid: 100), else null.
- paymentAmount: number if intent is "record_payment" (e.g. "100 rupaye de diye" -> paymentAmount: 100), else null.
- missingInformation: array of missing fields (e.g. ["unit price", "customer name"])
- clarificationRequired: boolean
- clarificationQuestion: polite question in simple Hindi/English if clarificationRequired is true, else null

Rules:
1. Never invent prices. If item price is not spoken, return unitPrice: null.
2. Never invent customer names or products.
3. Never assume missing quantities or units. Default unit to "piece" only if clearly countable and unitless, or "kg" if spoken as kilo.
4. Never calculate bill totals.
5. Never save bills or modify Firestore.
6. Preserve the meaning of Gujarati, Hindi, Hinglish and English item names (e.g. chini/ખાંડ -> Sugar, chawal/ચોખા -> Rice, or keep clear name).
7. Do not treat every spoken amount as a payment; distinguish between a sale ("250 rupaye ka samaan de do") and a payment ("100 rupaye de diye").`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    intent: {
      type: Type.STRING,
      description: 'One of: create_bill, record_payment, check_udhar, clarify',
    },
    customerName: { type: Type.STRING, nullable: true },
    items: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          quantity: { type: Type.NUMBER, nullable: true },
          unit: { type: Type.STRING, nullable: true },
          unitPrice: { type: Type.NUMBER, nullable: true },
        },
        required: ['name'],
      },
    },
    paymentMethod: {
      type: Type.STRING,
      nullable: true,
      description: 'One of: Cash, UPI, Udhar, or null',
    },
    amountPaid: { type: Type.NUMBER, nullable: true },
    paymentAmount: { type: Type.NUMBER, nullable: true },
    missingInformation: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    clarificationRequired: { type: Type.BOOLEAN },
    clarificationQuestion: { type: Type.STRING, nullable: true },
  },
  required: ['intent', 'items', 'missingInformation', 'clarificationRequired'],
};

const VALID_INTENTS = new Set(['create_bill', 'record_payment', 'check_udhar', 'clarify']);
const VALID_METHODS = new Set(['Cash', 'UPI', 'Udhar']);

export function normalizeAndValidateResponse(parsed) {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid JSON structure returned by Gemini.');
  }

  const intent = VALID_INTENTS.has(parsed.intent) ? parsed.intent : 'create_bill';

  const items = Array.isArray(parsed.items)
    ? parsed.items
        .filter((item) => item && typeof item.name === 'string' && item.name.trim())
        .map((item) => ({
          name: item.name.trim(),
          quantity:
            typeof item.quantity === 'number' && Number.isFinite(item.quantity) && item.quantity > 0
              ? item.quantity
              : 1,
          unit: typeof item.unit === 'string' && item.unit.trim() ? item.unit.trim() : 'piece',
          unitPrice:
            typeof item.unitPrice === 'number' && Number.isFinite(item.unitPrice) && item.unitPrice >= 0
              ? item.unitPrice
              : null,
        }))
    : [];

  const paymentMethod = VALID_METHODS.has(parsed.paymentMethod) ? parsed.paymentMethod : null;

  return {
    intent,
    customerName:
      typeof parsed.customerName === 'string' && parsed.customerName.trim()
        ? parsed.customerName.trim()
        : null,
    items,
    paymentMethod,
    amountPaid:
      typeof parsed.amountPaid === 'number' && Number.isFinite(parsed.amountPaid) && parsed.amountPaid >= 0
        ? parsed.amountPaid
        : null,
    paymentAmount:
      typeof parsed.paymentAmount === 'number' &&
      Number.isFinite(parsed.paymentAmount) &&
      parsed.paymentAmount > 0
        ? parsed.paymentAmount
        : null,
    missingInformation: Array.isArray(parsed.missingInformation)
      ? parsed.missingInformation.map(String)
      : [],
    clarificationRequired: Boolean(parsed.clarificationRequired),
    clarificationQuestion:
      typeof parsed.clarificationQuestion === 'string' && parsed.clarificationQuestion.trim()
        ? parsed.clarificationQuestion.trim()
        : null,
  };
}

export const interpretBillingCommand = onCall(
  {
    secrets: [geminiApiKey],
    cors: true,
    timeoutSeconds: 30,
    memory: '256MiB',
  },
  async (request) => {
    if (!request.auth?.uid) {
      throw new HttpsError('unauthenticated', 'Authentication is required to talk to Munim Ji.');
    }

    const uid = request.auth.uid;
    const { transcript, language = 'en-IN', shopId } = request.data || {};

    if (!shopId || typeof shopId !== 'string') {
      throw new HttpsError('invalid-argument', 'A valid shopId is required.');
    }

    if (!transcript || typeof transcript !== 'string' || transcript.trim().length < 2) {
      throw new HttpsError('invalid-argument', 'Please provide a billing command transcript.');
    }

    if (transcript.length > 1000) {
      throw new HttpsError('invalid-argument', 'Transcript is too long.');
    }

    const memberSnap = await adminDb
      .collection('shops')
      .doc(shopId)
      .collection('members')
      .doc(uid)
      .get();

    const shopSnap = await adminDb.collection('shops').doc(shopId).get();
    const isOwner = shopSnap.exists && shopSnap.data()?.ownerUid === uid;

    if (!memberSnap.exists && !isOwner) {
      throw new HttpsError('permission-denied', 'You do not have access to this shop.');
    }

    const apiKey = geminiApiKey.value();
    if (!apiKey) {
      throw new HttpsError('failed-precondition', 'GEMINI_API_KEY secret is not configured.');
    }

    const modelId = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    try {
      const ai = new GoogleGenAI({ apiKey });
      const response = await ai.models.generateContent({
        model: modelId,
        contents: `Selected speech language: ${language}\nShopkeeper command: "${transcript.trim()}"`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: RESPONSE_SCHEMA,
          temperature: 0.1,
        },
      });

      const rawText = response.text;
      if (!rawText) {
        throw new HttpsError('internal', 'Gemini returned an empty response.');
      }

      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        throw new HttpsError('internal', 'Gemini returned invalid JSON output.');
      }

      return normalizeAndValidateResponse(parsed);
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      const errMsg = String(error?.message || error || '');
      const status = error?.status || error?.code;
      console.error('interpretBillingCommand error:', { status, message: errMsg });

      if (status === 401 || status === 403 || errMsg.includes('API_KEY_INVALID')) {
        throw new HttpsError(
          'failed-precondition',
          'Gemini API key is invalid or unauthorized. Check GEMINI_API_KEY secret.'
        );
      }
      if (status === 404 || errMsg.includes('not found')) {
        throw new HttpsError(
          'failed-precondition',
          `Gemini model "${modelId}" was not found. Check GEMINI_MODEL setting.`
        );
      }
      if (status === 429 || errMsg.includes('RESOURCE_EXHAUSTED')) {
        throw new HttpsError(
          'resource-exhausted',
          'Gemini API quota exceeded. Please wait a moment and try again.'
        );
      }

      throw new HttpsError(
        'internal',
        `Munim Ji backend error: ${errMsg.slice(0, 140) || 'Unknown Gemini error'}`
      );
    }
  }
);
