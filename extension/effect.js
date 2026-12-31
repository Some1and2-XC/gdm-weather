import Clutter from 'gi://Clutter';
import Cogl from 'gi://Cogl';
import GObject from 'gi://GObject';
import Shell from 'gi://Shell';

// GNOME 50 has Shell.GLSLEffect; 51 replaced it with Clutter.ShaderEffect.
// Check for the API itself, so only the matching class is ever defined.
export function createEffect(typeName, declarations, code) {
    const Effect = Shell.GLSLEffect
        ? class extends Shell.GLSLEffect {
            vfunc_build_pipeline() {
                this.add_glsl_snippet(
                    Cogl.SnippetHook.FRAGMENT, declarations, code, true);
            }

            setFloat(name, value) {
                this.set_uniform_float(this.get_uniform_location(name), 1, [value]);
            }
        }
        : class extends Clutter.ShaderEffect {
            vfunc_get_static_snippet() {
                const snippet = Cogl.Snippet.new(
                    Cogl.SnippetHook.FRAGMENT, declarations, null);
                snippet.set_replace(code);
                return snippet;
            }

            setFloat(name, value) {
                this.set_uniform_float(name, 1, [value]);
            }
        };
    return GObject.registerClass({GTypeName: typeName}, Effect);
}
