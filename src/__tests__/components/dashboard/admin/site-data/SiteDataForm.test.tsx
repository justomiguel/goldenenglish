import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { dictEn } from "@/test/dictEn";

const saveSiteContactDataAction = vi.fn();
const refresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/app/[locale]/dashboard/admin/site-data/actions", () => ({
  saveSiteContactDataAction: (...args: unknown[]) => saveSiteContactDataAction(...args),
}));

import { SiteDataForm } from "@/components/dashboard/admin/site-data/SiteDataForm";

const labels = dictEn.dashboard.siteData;
const values = {
  name: "Club Sur",
  email: "club@example.com",
  phone: "+56 9 1111 2222",
  address: "Calle 1",
  whatsapp: "https://wa.me/56911112222",
  instagram: "https://instagram.com/club",
  facebook: "",
  youtube: "",
  tiktok: "",
};

describe("SiteDataForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads the current theme values", () => {
    render(
      <SiteDataForm locale="en" themeId="theme-1" values={values} labels={labels} />,
    );
    expect(screen.getByLabelText(labels.name)).toHaveValue("Club Sur");
    expect(screen.getByLabelText(labels.whatsapp)).toHaveValue("https://wa.me/56911112222");
    expect(screen.getByLabelText(labels.youtube)).toHaveValue("");
  });

  it("saves through the action", async () => {
    const user = userEvent.setup();
    saveSiteContactDataAction.mockResolvedValue({ ok: true });
    render(
      <SiteDataForm locale="en" themeId="theme-1" values={values} labels={labels} />,
    );
    await user.click(screen.getByRole("button", { name: labels.save }));
    expect(saveSiteContactDataAction).toHaveBeenCalledWith(
      expect.objectContaining({
        locale: "en",
        themeId: "theme-1",
        name: "Club Sur",
        whatsapp: "https://wa.me/56911112222",
      }),
    );
    expect(refresh).toHaveBeenCalled();
    expect(screen.getByText(labels.saved)).toBeInTheDocument();
  });

  it("shows the sentence for a known error code", async () => {
    const user = userEvent.setup();
    saveSiteContactDataAction.mockResolvedValue({ ok: false, code: "whatsapp" });
    render(
      <SiteDataForm locale="en" themeId="theme-1" values={values} labels={labels} />,
    );
    await user.click(screen.getByRole("button", { name: labels.save }));
    expect(screen.getByText(labels.errors.whatsapp)).toBeInTheDocument();
  });

  it("shows the raw code when the sentence is missing", async () => {
    const user = userEvent.setup();
    saveSiteContactDataAction.mockResolvedValue({ ok: false, code: "odd_code" });
    render(
      <SiteDataForm locale="en" themeId="theme-1" values={values} labels={labels} />,
    );
    await user.click(screen.getByRole("button", { name: labels.save }));
    expect(screen.getByText(/odd_code/)).toBeInTheDocument();
    expect(screen.queryByText(labels.errors.unknown)).not.toBeInTheDocument();
  });
});
