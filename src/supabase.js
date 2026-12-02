import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && anonKey);
export const supabase = supabaseConfigured ? createClient(url, anonKey) : null;
```[span_4](start_span)[span_4](end_span)

5. اضغط على **Commit changes...** ثم **Commit changes** لتأكيد الحفظ.

---

قل لي: هل تم حفظ `supabase.js` داخل `src` وظهر بجانب `main.jsx`[span_5](start_span)[span_5](end_span)[span_6](start_span)[span_6](end_span)؟
