//! Dviglo Proc Macros
//!
//! Provides `#[game_component]` attribute macro for easy component definition.

use proc_macro::TokenStream;
use quote::quote;
use syn::{parse_macro_input, DeriveInput, ItemStruct};

/// Атрибут для игрового компонента.
///
/// Автоматически реализует трейт `Component` и добавляет необходимые методы.
///
/// # Пример
/// ```rust,ignore
/// #[game_component]
/// struct Player {
///     speed: f32,
///     health: i32,
/// }
///
/// impl Player {
///     fn on_start(&mut self, ctx: &mut Context) {
///         ctx.log("Player spawned!");
///     }
///     fn on_update(&mut self, ctx: &mut Context, dt: f32) {
///         // Movement logic
///     }
/// }
/// ```
#[proc_macro_attribute]
pub fn game_component(_attr: TokenStream, item: TokenStream) -> TokenStream {
    let input = parse_macro_input!(item as ItemStruct);
    let name = &input.ident;
    let vis = &input.vis;
    let fields = &input.fields;
    let attrs = &input.attrs;

    let expanded = quote! {
        #(#attrs)*
        #vis struct #name #fields

        impl dviglo_core::scene::Component for #name {
            fn as_any(&self) -> &dyn std::any::Any { self }
            fn as_any_mut(&mut self) -> &mut dyn std::any::Any { self }
        }
    };

    TokenStream::from(expanded)
}

/// Макрос для быстрого создания Entity
///
/// # Пример
/// ```rust,ignore
/// let player = entity!("Player",
///     position: (0, 1, 0),
///     tags: ["player", "character"],
///     components: [PlayerComponent { speed: 5.0 }]
/// );
/// ```
#[proc_macro]
pub fn entity(input: TokenStream) -> TokenStream {
    // Simplified — would parse the DSL
    TokenStream::new()
}
