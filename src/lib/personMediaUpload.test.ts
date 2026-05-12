import { describe, expect, it } from "vitest";
import { sanitizeFileNameSegment, storagePathFromAvatarsPublicUrl } from "@/lib/personMediaUpload";

describe("personMediaUpload", () => {
  it("sanitizes unsafe filename segments", () => {
    expect(sanitizeFileNameSegment("../../etc/passwd")).not.toContain("/");
    expect(sanitizeFileNameSegment("  ")).toBe("image");
  });

  it("parses avatars public URL path", () => {
    const url = "https://abc.supabase.co/storage/v1/object/public/avatars/fam-1/p-2/gallery/x%20y.jpg";
    expect(storagePathFromAvatarsPublicUrl(url)).toBe("fam-1/p-2/gallery/x y.jpg");
  });
});
