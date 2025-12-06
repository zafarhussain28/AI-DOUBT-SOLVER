export default {
  async fetch(request, env) {

    const headers = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== "POST") {
      return new Response("Send POST with form-data containing 'image'.", { status: 400, headers });
    }

    try {
      const form = await request.formData();
      const file = form.get("image");

      if (!file) {
        return new Response("No image sent.", { status: 400, headers });
      }

      // Image → Base64
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const base64Image = btoa(String.fromCharCode(...bytes));

      // Prompt
      const prompt = `
      You MUST output all mathematical expressions using KaTeX/LaTeX format exactly like on https://katex.org.

      STRICT RULES:
      - All equations must be inside $$ ... $$ (block) or \( ... \) (inline).
      - Use \sqrt{} for square roots.
      - Use ^ for powers: a^{2}, (x+1)^{3}, etc.
      - Use \frac{}{} for fractions.
      - Use \int, \sum, \lim etc. when needed.
      - DO NOT write math in plain text like sqrt(3), x^2, 1/y.
      - DO NOT write ASCII math. ONLY KaTeX-valid LaTeX.
      - Make the steps clean, readable, and suitable for rendering by KaTeX.

      FORMAT OUTPUT LIKE THIS:

      QUESTION:
      (Question rewritten, math inside $$ ... $$)

      IDEA:
      (short explanation)

      STEPS:
      Step 1: ...
      Include equations inside $$ ... $$
      Example:
      $$
      (a+b)(a-b) = a^{2} - b^{2}
      $$

      ANSWER:
      Final Answer:
      $$
      x = 2 \quad \text{or} \quad x = -2
      $$

      If any part of the image is unclear, say:
      "Unclear part detected: ____"

      Output ONLY KaTeX-compatible LaTeX for all math.
      `;



      // ------------------- CALL GEMINI 2.5 (CORRECT ENDPOINT) -------------------
      const response = await fetch(
        "https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=" + env.GEMINI_API_KEY,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    inlineData: {
                      mimeType: file.type,
                      data: base64Image
                    }
                  },
                  { text: prompt }
                ]
              }
            ]
          })
        }
      );

      const result = await response.json();

      const output =
        result?.candidates?.[0]?.content?.parts
          ?.map(p => p.text || "")
          .join("\n")
        || result?.error?.message
        || "No response returned.";

      return new Response(output, { status: 200, headers });

    } catch (err) {
      return new Response("Error: " + err.message, { status: 500, headers });
    }
  }
};