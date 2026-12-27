//
//  FinoraColors.swift
//
//  Finora's semantic colours for SwiftUI, with light and dark appearances. The values match the web app
//  (src/styles/base/colors.css). Views use these names and never a hex value.
//

import SwiftUI
import UIKit

extension UIColor {
    /// An opaque sRGB colour from 0xRRGGBB.
    convenience init(rgb: UInt32) {
        self.init(
            red: CGFloat((rgb >> 16) & 0xFF) / 255,
            green: CGFloat((rgb >> 8) & 0xFF) / 255,
            blue: CGFloat(rgb & 0xFF) / 255,
            alpha: 1
        )
    }
}

extension Color {
    /// A colour that follows the appearance: one value for light mode, one for dark mode.
    private static func dynamic(light: UInt32, dark: UInt32) -> Color {
        Color(uiColor: UIColor { traits in
            UIColor(rgb: traits.userInterfaceStyle == .dark ? dark : light)
        })
    }

    /// A colour that is the same in both appearances.
    private static func fixed(_ rgb: UInt32) -> Color {
        Color(uiColor: UIColor(rgb: rgb))
    }

    // MARK: Primary accent
    static let accentPrimary = dynamic(light: 0x1F5FD1, dark: 0x6EA8FF) // buttons, active tabs, key highlights
    static let accentPressed = dynamic(light: 0x1B52B8, dark: 0x8CBBFF)
    static let accentSoft = dynamic(light: 0xE7EEFC, dark: 0x17264A) // tinted background behind accent text
    static let onAccent = dynamic(light: 0xFFFFFF, dark: 0x0B1220) // text and icons on accentPrimary

    // MARK: Secondary accent
    static let accentSecondary = dynamic(light: 0x0F6E66, dark: 0x4FD1C5) // badges, subtle highlights
    static let accentSecondarySoft = dynamic(light: 0xDDF1EF, dark: 0x103234)

    // MARK: Backgrounds
    static let backgroundPrimary = dynamic(light: 0xF2F2F7, dark: 0x0B1220) // screen canvas
    static let surface = dynamic(light: 0xFFFFFF, dark: 0x151E2E) // cards, grouped lists, sheets
    static let surfaceRaised = dynamic(light: 0xF4F5F9, dark: 0x1B2739)
    static let fill = dynamic(light: 0xE9EBF0, dark: 0x1E2A3D) // text fields, progress tracks
    static let separator = dynamic(light: 0xE2E4EA, dark: 0x26334A)

    // MARK: Text
    static let textPrimary = dynamic(light: 0x0F172A, dark: 0xF1F5F9)
    static let textSecondary = dynamic(light: 0x4B5568, dark: 0xA3AEC0)
    static let textTertiary = dynamic(light: 0x667085, dark: 0x8793A8)

    // MARK: States
    static let success = dynamic(light: 0x137333, dark: 0x4ADE80)
    static let warning = dynamic(light: 0x8C4B00, dark: 0xFBBF24)
    static let destructive = dynamic(light: 0xB91C1C, dark: 0xF87171)
    static let information = dynamic(light: 0x0369A1, dark: 0x38BDF8)
    static let destructiveFill = dynamic(light: 0xB91C1C, dark: 0xCF3F3F) // solid fill under white text

    // MARK: Net worth card
    static let heroStart = dynamic(light: 0x0A2458, dark: 0x0B2250)
    static let heroEnd = dynamic(light: 0x1553A8, dark: 0x134890)
    static let heroText = fixed(0xFFFFFF)
    static let heroTextSecondary = fixed(0xDBE7FF)
    static let heroPositive = fixed(0x8CF2B4)
    static let heroNegative = fixed(0xFFC2BD)

    // MARK: Data identity (categories, asset classes, chart slices)
    static let dataBlue = dynamic(light: 0x2F6FD0, dark: 0x6EA8FE)
    static let dataIndigo = dynamic(light: 0x4F46E5, dark: 0x9AA0FF)
    static let dataPeriwinkle = dynamic(light: 0x5C6BC0, dark: 0xAAB4F0)
    static let dataViolet = dynamic(light: 0x6E56CF, dark: 0xB4A0F5)
    static let dataLavender = dynamic(light: 0x8257B5, dark: 0xC9A8F0)
    static let dataPurple = dynamic(light: 0x9B47B8, dark: 0xD693EA)
    static let dataPink = dynamic(light: 0xC2397A, dark: 0xF58DBB)
    static let dataRose = dynamic(light: 0xA9507F, dark: 0xE8A0C8)
    static let dataRed = dynamic(light: 0xC8352C, dark: 0xFF8A80)
    static let dataOrange = dynamic(light: 0xC2541F, dark: 0xFF9B6A)
    static let dataAmber = dynamic(light: 0xA96A12, dark: 0xE8B15C)
    static let dataGold = dynamic(light: 0x96720A, dark: 0xF0C43C)
    static let dataBrown = dynamic(light: 0x8C6A3B, dark: 0xCFA873)
    static let dataTaupe = dynamic(light: 0x7C7262, dark: 0xBDB3A2)
    static let dataGreen = dynamic(light: 0x2F7D46, dark: 0x7BD694)
    static let dataEmerald = dynamic(light: 0x12804A, dark: 0x4ADE9A)
    static let dataTeal = dynamic(light: 0x0E7C86, dark: 0x4FD1C5)
    static let dataCyan = dynamic(light: 0x1F7499, dark: 0x63C3EE)
    static let dataSteel = dynamic(light: 0x46708E, dark: 0x8FB7D3)
    static let dataNavy = dynamic(light: 0x27457A, dark: 0x8FB0EA)
    static let dataSlate = dynamic(light: 0x6B7280, dark: 0xA0A9B8)
}

extension LinearGradient {
    /// The brand gradient: app logo, profile avatar.
    static let brand = LinearGradient(
        colors: [Color(uiColor: UIColor(rgb: 0x1A4DAE)), Color(uiColor: UIColor(rgb: 0x2E6FD6))],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )

    /// The net worth card.
    static let netWorth = LinearGradient(
        colors: [.heroStart, .heroEnd],
        startPoint: .topLeading,
        endPoint: .bottomTrailing
    )
}

// MARK: - Components that use the tokens

/// The main action button: accent fill, readable label in both appearances, dimmed while pressed.
struct PrimaryButtonStyle: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .foregroundStyle(Color.onAccent)
            .frame(maxWidth: .infinity, minHeight: 50)
            .background(
                configuration.isPressed ? Color.accentPressed : Color.accentPrimary,
                in: RoundedRectangle(cornerRadius: 12, style: .continuous)
            )
    }
}

/// A card or grouped-list surface.
struct SurfaceCard: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(16)
            .background(Color.surface, in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }
}

extension View {
    func surfaceCard() -> some View { modifier(SurfaceCard()) }
}
