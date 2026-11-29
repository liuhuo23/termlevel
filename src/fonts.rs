//! Installed font families offered by Settings → Appearance and Terminal.

use nsh_core::prelude::*;

/// One installed family, as Settings lists it.
#[derive(Clone, Debug, PartialEq, JsObject)]
pub struct FontFamily {
    /// Family name, usable as one entry of a `fontFamily` list.
    pub name: String,
    /// Fixed pitch: the family can drive the terminal grid.
    pub mono: bool,
}

/// The system font database, read on demand.
#[module]
pub struct Fonts;

#[module]
impl Fonts {
    /// Installed families in the order the platform lists them in font
    /// pickers, which starts with the last family the user chose. Empty when
    /// the platform has no font database to read.
    pub fn families() -> Vec<FontFamily> {
        platform::families()
    }
}

#[cfg(target_os = "macos")]
mod platform {
    use super::FontFamily;
    use core::ptr::NonNull;
    use objc2_core_foundation::{CFString, CGSize};
    use objc2_core_text::{
        CTFont, CTFontManagerCopyAvailableFontFamilyNames, CTFontOrientation,
        CTFontSymbolicTraits,
    };

    pub(super) fn families() -> Vec<FontFamily> {
        // SAFETY: CoreText returns an owned array of CFStrings sorted for UI
        // display. Every index below is inside it, so each value is a
        // CFString that outlives the borrow.
        let names = unsafe { CTFontManagerCopyAvailableFontFamilyNames() };
        (0..names.count())
            .filter_map(|index| {
                let name = unsafe { names.value_at_index(index) } as *const CFString;
                let name = unsafe { name.as_ref()? };
                Some(describe(&name.to_string()))
            })
            .collect()
    }

    /// A family and whether it can drive a fixed terminal grid.
    fn describe(family: &str) -> FontFamily {
        let name = CFString::from_str(family);
        // SAFETY: A family name resolves to its regular face; a name the
        // system does not know falls back to a system face instead of
        // failing, so the trait and advance reads below are always valid.
        let font = unsafe { CTFont::with_name(&name, 12.0, std::ptr::null()) };
        FontFamily {
            name: family.to_owned(),
            mono: fixed_pitch(&font),
        }
    }

    /// Fixed pitch with one Latin advance: CJK families report the monospace
    /// trait for their ideographs but fall back to a proportional Latin face,
    /// which cannot fill a terminal cell.
    fn fixed_pitch(font: &CTFont) -> bool {
        // SAFETY: plain trait and glyph reads on a font this module owns.
        let traits = unsafe { font.symbolic_traits() };
        if !traits.contains(CTFontSymbolicTraits::TraitMonoSpace) {
            return false;
        }
        let mut characters = [b'm' as u16, b'i' as u16];
        let mut glyphs = [0_u16; 2];
        let mut advances = [CGSize { width: 0.0, height: 0.0 }; 2];
        // SAFETY: both buffers hold two elements for a count of two.
        let mapped = unsafe {
            font.glyphs_for_characters(
                NonNull::new(characters.as_mut_ptr()).expect("two characters"),
                NonNull::new(glyphs.as_mut_ptr()).expect("two glyphs"),
                2,
            )
        };
        if !mapped {
            return false;
        }
        // SAFETY: the glyph buffer holds the two mapped glyphs.
        unsafe {
            font.advances_for_glyphs(
                CTFontOrientation::Default,
                NonNull::new(glyphs.as_mut_ptr()).expect("two glyphs"),
                advances.as_mut_ptr(),
                2,
            )
        };
        (advances[0].width - advances[1].width).abs() < 0.001
    }
}

#[cfg(not(target_os = "macos"))]
mod platform {
    use super::FontFamily;

    pub(super) fn families() -> Vec<FontFamily> {
        Vec::new()
    }
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::Fonts;

    #[test]
    fn installed_families_are_named_and_flagged() {
        let families = Fonts::families();
        assert!(!families.is_empty(), "macOS always ships font families");
        assert!(families.iter().all(|family| !family.name.is_empty()));
        assert!(families.iter().any(|family| family.mono), "monospace families exist");
        assert!(families.iter().any(|family| !family.mono), "proportional families exist");
        assert!(families.iter().any(|family| family.name == "Menlo" && family.mono));
    }
}


