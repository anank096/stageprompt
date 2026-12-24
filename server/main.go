// Stage Prompt. Run on a trusted private LAN, without an external service.
package main

import (
	"bytes"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/netip"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strconv"
	"strings"
	"sync"
	"time"
)

//go:embed StagePrompt.html
var page []byte

type Snapshot struct {
	Rev   int64           `json:"rev"`
	State json.RawMessage `json:"state,omitempty"`
}
type Room struct {
	sync.Mutex
	saved     Snapshot
	file, key string
	hosts     []string
	viewers   map[string]time.Time
	devices   map[string]map[string]string
}

func isLocal(addr string) bool {
	ip, err := netip.ParseAddr(addr)
	return err == nil && (ip.IsLoopback() || ip.IsPrivate())
}
func networks(port int) []string {
	var hosts []string
	list, _ := net.InterfaceAddrs()
	for _, a := range list {
		if v, ok := a.(*net.IPNet); ok && v.IP.To4() != nil && v.IP.IsPrivate() {
			hosts = append(hosts, fmt.Sprintf("http://%s:%d", v.IP.String(), port))
		}
	}
	sort.Slice(hosts, func(i, j int) bool { return hosts[i] > hosts[j] })
	if len(hosts) == 0 {
		hosts = []string{fmt.Sprintf("http://127.0.0.1:%d", port)}
	}
	return hosts
}
func validRoom(raw json.RawMessage) bool {
	var s struct {
		Index int
		Items []struct {
			Dur                 int
			Title, Person, Mode string
		}
		Name           string
		Start          *float64
		Elapsed, Extra float64
		Msg            *struct {
			Text, Color string
			Flash       bool
		}
	}
	if json.Unmarshal(raw, &s) != nil || len(s.Items) < 1 || len(s.Items) > 200 || s.Index < 0 || s.Index >= len(s.Items) {
		return false
	}
	for _, v := range s.Items {
		if v.Dur < 1 || v.Dur > 359999 || v.Title == "" || (v.Mode != "up" && v.Mode != "down" && v.Mode != "clock" && v.Mode != "downClock" && v.Mode != "upClock" && v.Mode != "hidden") {
			return false
		}
	}
	return true
}
func valid(raw json.RawMessage) bool {
	if !validRoom(raw) {
		return false
	}
	var root struct{ Rooms []json.RawMessage }
	if json.Unmarshal(raw, &root) != nil {
		return false
	}
	seen := map[string]bool{"main": true}
	for _, child := range root.Rooms {
		var meta struct {
			Rid   string
			Rooms json.RawMessage
		}
		if json.Unmarshal(child, &meta) != nil || meta.Rid == "" || len(meta.Rid) > 50 || seen[meta.Rid] || len(meta.Rooms) > 0 || !validRoom(child) {
			return false
		}
		seen[meta.Rid] = true
	}
	return true
}
func openRoom(dir string, hosts []string) (*Room, error) {
	var code [24]byte
	rand.Read(code[:])
	r := &Room{file: filepath.Join(dir, "rundown.json"), key: hex.EncodeToString(code[:]), hosts: hosts, viewers: make(map[string]time.Time)}
	b, err := os.ReadFile(r.file)
	if os.IsNotExist(err) {
		r.saved.State = json.RawMessage(firstRoom)
		return r, nil
	}
	if err != nil {
		return nil, err
	}
	if json.Unmarshal(b, &r.saved) != nil || !valid(r.saved.State) {
		return nil, fmt.Errorf("data tidak terbaca. Cadangkan lalu pindahkan %s", r.file)
	}
	return r, nil
}
func (r *Room) save(s Snapshot) error {
	b, err := json.Marshal(s)
	if err != nil {
		return err
	}
	tmp := r.file + ".tmp"
	if err = os.WriteFile(tmp, b, 0600); err != nil {
		return err
	}
	if err = os.Rename(tmp, r.file); err != nil {
		return err
	}
	r.saved = s
	return nil
}

const defaultMessages = `[{"id":"q0","text":"Sisa 5 menit","color":"#bcf65b"},{"id":"q1","text":"Sisa 1 menit","color":"#ffca52"},{"id":"q2","text":"Waktu habis","color":"#ff646d"}]`
const firstRoom = `{"name":"Demo Acara Tahunan","eventDate":"2026-12-26","eventTime":"09:00","index":0,"start":null,"elapsed":0,"extra":0,"msg":null,"yellow":60,"red":10,"auto":false,"showNext":true,"clock":true,"items":[{"id":"0","title":"Pembukaan","person":"MC","dur":300,"mode":"down"},{"id":"1","title":"Sambutan","person":"Direktur Utama","dur":600,"mode":"down"},{"id":"2","title":"Presentasi 1","person":"Tim A","dur":900,"mode":"down"},{"id":"3","title":"Presentasi 2","person":"Tim B","dur":900,"mode":"down"},{"id":"4","title":"Presentasi 3","person":"Tim C","dur":900,"mode":"down"},{"id":"5","title":"Diskusi & tanya jawab","person":"Seluruh peserta","dur":1200,"mode":"down"},{"id":"6","title":"Penutup","person":"MC","dur":300,"mode":"down"}],"rid":"main","pinned":false,"messages":[{"id":"q0","text":"Sisa 5 menit","color":"#bcf65b"},{"id":"q1","text":"Sisa 1 menit","color":"#ffca52"},{"id":"q2","text":"Waktu habis","color":"#ff646d"}],"rooms":[{"name":"Demo: Pawnee Townhall","eventDate":"2026-05-09","eventTime":"09:00","index":2,"start":null,"elapsed":599000,"extra":0,"msg":null,"yellow":90,"red":20,"auto":false,"showNext":true,"clock":true,"items":[{"title":"Welcome","person":"Leslie Knope","dur":300,"id":"demo-0","mode":"down","notes":"","heading":""},{"title":"Audience Mic","person":"Residents","dur":600,"id":"demo-1","mode":"down","notes":"","heading":""},{"title":"Goals of the Evening","person":"Leslie + April","dur":900,"id":"demo-2","mode":"down","notes":"","heading":"Audience Mic"},{"title":"School Project Funding","person":"Donna","dur":1800,"id":"demo-3","mode":"down","notes":"","heading":""},{"title":"Parks Department Funding","person":"Leslie","dur":1800,"id":"demo-4","mode":"down","notes":"","heading":""},{"title":"Break","person":"","dur":600,"id":"demo-5","mode":"down","notes":"","heading":""},{"title":"Lot 48 Repurposing, Beautification","person":"Ann","dur":1200,"id":"demo-6","mode":"down","notes":"","heading":""},{"title":"Police Chief Address","person":"Leslie","dur":1800,"id":"demo-7","mode":"down","notes":"“legitimately funny”","heading":""},{"title":"Public Works","person":"Chris","dur":600,"id":"demo-8","mode":"down","notes":"","heading":""},{"title":"Library Budget","person":"Tammy","dur":600,"id":"demo-9","mode":"down","notes":"","heading":""},{"title":"City Planning","person":"Ben","dur":900,"id":"demo-10","mode":"down","notes":"","heading":""},{"title":"Community Feedback","person":"Tom","dur":900,"id":"demo-11","mode":"down","notes":"","heading":""},{"title":"Town Hall Q&A","person":"All","dur":1200,"id":"demo-12","mode":"down","notes":"","heading":""},{"title":"Closing Remarks","person":"Leslie","dur":300,"id":"demo-13","mode":"down","notes":"","heading":""},{"title":"End of Show","person":"","dur":300,"id":"demo-14","mode":"down","notes":"","heading":""}],"rid":"townhall","pinned":true,"rank":-3,"zone":"America/Los_Angeles","hour12":true,"messages":[{"id":"first","text":"Please wrap up","color":"#ffffff"},{"id":"second","text":"","color":"#ffffff"}]},{"name":"APA 2022 Main Event","eventDate":"2026-05-11","eventTime":"10:00","index":0,"start":null,"elapsed":0,"extra":0,"msg":null,"yellow":60,"red":10,"auto":false,"showNext":true,"clock":true,"items":[{"title":"Main Event","person":"","dur":600,"id":"demo-0","mode":"down","notes":"","heading":""}],"rid":"apa-main","rank":-2,"zone":"Europe/Berlin","messages":[{"id":"q1","text":"Sisa 1 menit","color":"#ffca52"}]},{"name":"APA 2022 Pre Show","eventDate":"2026-05-11","eventTime":"10:00","index":0,"start":null,"elapsed":0,"extra":0,"msg":null,"yellow":60,"red":10,"auto":false,"showNext":true,"clock":true,"items":[{"title":"House open","person":"","dur":120,"id":"demo-0","mode":"down","notes":"","heading":""},{"title":"Intro","person":"","dur":120,"id":"demo-1","mode":"down","notes":"","heading":""},{"title":"Welcome","person":"","dur":120,"id":"demo-2","mode":"down","notes":"","heading":""},{"title":"Sound check","person":"","dur":120,"id":"demo-3","mode":"down","notes":"","heading":""},{"title":"Stand by","person":"","dur":120,"id":"demo-4","mode":"down","notes":"","heading":""}],"rid":"apa-pre","rank":-1,"zone":"Europe/Berlin","messages":[{"id":"q1","text":"Sisa 1 menit","color":"#ffca52"}]}]}`

type obj map[string]json.RawMessage

func encode(v any) json.RawMessage {
	b, _ := json.Marshal(v)
	return b
}
func strval(v json.RawMessage) string {
	var s string
	json.Unmarshal(v, &s)
	return s
}
func (r *Room) grant(id, role string) string {
	mac := hmac.New(sha256.New, []byte(r.key))
	mac.Write([]byte(role + "|" + id))
	return hex.EncodeToString(mac.Sum(nil))
}

var scopes = []string{"control", "operator", "moderator", "ask"}

func (r *Room) access(id, key string) string {
	if key == "" {
		return "viewer"
	}
	if hmac.Equal([]byte(key), []byte(r.key)) {
		return "admin"
	}
	for _, scope := range scopes {
		if hmac.Equal([]byte(key), []byte(r.grant(id, scope))) {
			return scope
		}
	}
	return "viewer"
}
func locate(raw json.RawMessage, id string) (obj, func() json.RawMessage) {
	var root obj
	json.Unmarshal(raw, &root)
	if string(root["deleted"]) != "true" && id == "main" && root != nil {
		return root, func() json.RawMessage { return encode(root) }
	}
	var rooms []obj
	json.Unmarshal(root["rooms"], &rooms)
	for _, x := range rooms {
		if strval(x["rid"]) == id && string(x["deleted"]) != "true" {
			return x, func() json.RawMessage { root["rooms"] = encode(rooms); return encode(root) }
		}
	}
	return nil, nil
}
func subset(x obj, role string) obj {
	if x == nil {
		return nil
	}
	if role == "ask" {
		return obj{"name": x["name"], "rid": x["rid"]}
	}
	delete(x, "folders")
	delete(x, "rooms")
	if role == "viewer" || role == "operator" {
		delete(x, "messages")
		delete(x, "log")
	}
	if role == "viewer" || role == "moderator" {
		var items []obj
		if json.Unmarshal(x["items"], &items) == nil {
			for _, it := range items {
				delete(it, "notes")
			}
			x["items"] = encode(items)
		}
	}
	return x
}
func updateScoped(raw, input json.RawMessage, id, role string) (json.RawMessage, bool) {
	dst, pack := locate(raw, id)
	var src obj
	if dst == nil || json.Unmarshal(input, &src) != nil || strval(src["rid"]) != id || !valid(input) {
		return nil, false
	}
	keys := "modified"
	if role == "moderator" || role == "control" {
		keys += " messages msg"
	}
	if role == "operator" || role == "control" {
		keys += " start elapsed extra index origin goal blackout flashAt onAir log"
	}
	if role == "control" {
		keys += " name items yellow red auto showNext clock eventTime eventDate outputs overtime hour12 zone flashScreen"
	}
	if role == "operator" {
		var a, b []obj
		if json.Unmarshal(dst["items"], &a) != nil || json.Unmarshal(src["items"], &b) != nil || len(a) != len(b) {
			return nil, false
		}
		for i := range a {
			if strval(a[i]["id"]) != strval(b[i]["id"]) {
				return nil, false
			}
			a[i]["dur"] = b[i]["dur"]
			a[i]["mode"] = b[i]["mode"]
			if string(b[i]["due"]) == "null" {
				a[i]["due"] = encode(nil)
			}
		}
		dst["items"] = encode(a)
	}
	for _, key := range strings.Fields(keys) {
		if value, ok := src[key]; ok {
			dst[key] = value
		}
	}
	if !valid(encode(dst)) {
		return nil, false
	}
	return pack(), true
}
func (r *Room) question(w http.ResponseWriter, q *http.Request, id, role string) {
	if q.Method != "POST" || q.Header.Get("X-Pentas") != "1" || role != "ask" {
		http.Error(w, "Akses ditolak", 403)
		return
	}
	var form struct{ Body, Author string }
	if json.NewDecoder(http.MaxBytesReader(w, q.Body, 2048)).Decode(&form) != nil {
		http.Error(w, "Format", 400)
		return
	}
	text := strings.TrimSpace(form.Body)
	author := strings.TrimSpace(form.Author)
	if text == "" || len([]rune(text)) > 125 || len([]rune(author)) > 30 {
		http.Error(w, "Panjang", 400)
		return
	}
	if author != "" {
		text += " — " + author
	}
	r.Lock()
	defer r.Unlock()
	x, pack := locate(r.saved.State, id)
	if x == nil {
		http.NotFound(w, q)
		return
	}
	var messages []obj
	if len(x["messages"]) == 0 && id == "main" {
		json.Unmarshal([]byte(defaultMessages), &messages)
	} else {
		json.Unmarshal(x["messages"], &messages)
	}
	if len(messages) >= 160 {
		http.Error(w, "Penuh", 409)
		return
	}
	var code [10]byte
	rand.Read(code[:])
	messages = append(messages, obj{"id": encode(hex.EncodeToString(code[:])), "text": encode(text), "question": encode(true), "color": encode("#ffffff")})
	x["messages"] = encode(messages)
	state := pack()
	if len(state) > 4000000 || r.save(Snapshot{Rev: r.saved.Rev + 1, State: state}) != nil {
		http.Error(w, "Penyimpanan", 500)
		return
	}
	w.WriteHeader(204)
}
func (r *Room) ServeHTTP(w http.ResponseWriter, q *http.Request) {
	ip, _, err := net.SplitHostPort(q.RemoteAddr)
	if err != nil || !isLocal(ip) {
		http.Error(w, "Jaringan lokal saja", 403)
		return
	}
	host, _, err := net.SplitHostPort(q.Host)
	if err != nil || (!isLocal(host) && host != "localhost") {
		http.Error(w, "Gunakan IP lokal", 403)
		return
	}
	if origin := q.Header.Get("Origin"); origin != "" && origin != "http://"+q.Host {
		http.Error(w, "Origin", 403)
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Set("X-Frame-Options", "DENY")
	w.Header().Set("Referrer-Policy", "no-referrer")
	if q.URL.Path == "/" && q.Method == "GET" {
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		http.ServeContent(w, q, "StagePrompt.html", time.Time{}, bytes.NewReader(page))
		return
	}
	roomID := q.URL.Query().Get("room")
	if roomID == "" {
		roomID = "main"
	}
	if len(roomID) > 50 {
		http.Error(w, "Room", 400)
		return
	}
	role := r.access(roomID, q.Header.Get("X-Operator"))
	admin := role == "admin"
	op := role != "viewer"
	if q.URL.Path == "/api/question" {
		r.question(w, q, roomID, role)
		return
	}
	if q.URL.Path != "/api/state" {
		http.NotFound(w, q)
		return
	}
	known, err := strconv.ParseInt(q.URL.Query().Get("rev"), 10, 64)
	if err != nil {
		known = -1
	}
	status := 200
	var next Snapshot
	if q.Method == "POST" {
		if !op || role == "ask" || q.Header.Get("X-Pentas") != "1" {
			http.Error(w, "Khusus operator", 403)
			return
		}
		raw, err := io.ReadAll(http.MaxBytesReader(w, q.Body, 4000000))
		if err != nil || json.Unmarshal(raw, &next) != nil || !valid(next.State) {
			http.Error(w, "Data tidak sesuai", 400)
			return
		}
	} else if q.Method != "GET" {
		http.Error(w, "GET atau POST", 405)
		return
	}
	r.Lock()
	if q.Method == "POST" {
		known = -1
		if next.Rev != r.saved.Rev {
			status = 409
		} else {
			if !admin {
				merged, ok := updateScoped(r.saved.State, next.State, roomID, role)
				if !ok || len(merged) > 4000000 {
					r.Unlock()
					http.Error(w, "Data room tidak sesuai", 400)
					return
				}
				next.State = merged
			}
			next.Rev++
			if err = r.save(next); err != nil {
				r.Unlock()
				http.Error(w, "Penyimpanan gagal", 500)
				return
			}
		}
	}
	now := time.Now()
	for id, t := range r.viewers {
		if now.Sub(t) > 10*time.Second {
			delete(r.viewers, id)
			delete(r.devices, id)
		}
	}
	if id := q.URL.Query().Get("screen"); len(id) > 0 && len(id) <= 32 && (len(r.viewers) < 500 || !r.viewers[roomID+"|"+id].IsZero()) {
		r.viewers[roomID+"|"+id] = now
		if r.devices == nil {
			r.devices = make(map[string]map[string]string)
		}
		device, roleName := q.URL.Query().Get("device"), q.URL.Query().Get("type")
		if len(device) > 160 {
			device = ""
		}
		if len(roleName) > 32 {
			roleName = ""
		}
		r.devices[roomID+"|"+id] = map[string]string{"name": device, "role": roleName}
	}
	data := map[string]any{"rev": r.saved.Rev, "operator": op, "role": role, "now": now.UnixMilli(), "lan": r.hosts[0]}
	if admin {
		data["hosts"] = r.hosts
		links := map[string]string{}
		for _, k := range scopes {
			links[k] = r.grant(roomID, k)
		}
		data["links"] = links
		data["linkRoom"] = roomID
	}
	if admin || role == "control" {
		screens := 0
		var devices []map[string]string
		for key := range r.viewers {
			if strings.HasPrefix(key, roomID+"|") {
				screens++
				devices = append(devices, r.devices[key])
			}
		}
		data["screens"] = screens
		data["devices"] = devices
	}
	if r.saved.Rev != known {
		if admin || len(r.saved.State) == 0 {
			data["state"] = r.saved.State
		} else {
			current, _ := locate(r.saved.State, roomID)
			if current == nil {
				data["missing"] = true
				data["missingRoom"] = true
				data["state"] = nil
			} else {
				current = subset(current, role)
				if roomID == "main" || role == "ask" {
					data["state"] = current
				} else {
					view := obj{}
					for k, v := range current {
						view[k] = v
					}
					view["rooms"] = encode([]obj{current})
					data["state"] = view
				}
			}
		}
	}
	r.Unlock()
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}
func startBrowser(url string) error {
	switch runtime.GOOS {
	case "windows":
		return exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start()
	case "darwin":
		return exec.Command("/usr/bin/open", url).Start()
	default:
		return exec.Command("xdg-open", url).Start()
	}
}
func run() error {
	page = bytes.Replace(page, []byte("window.PENTAS_LAN=false;"), []byte("window.PENTAS_LAN=true;"), 1)
	base, err := os.UserConfigDir()
	if err != nil {
		return err
	}
	dir := filepath.Join(base, "Pentas-Lokal")
	if err = os.MkdirAll(dir, 0700); err != nil {
		return err
	}
	port := 8787
	ln, err := net.Listen("tcp4", fmt.Sprintf(":%d", port))
	if err != nil {
		return fmt.Errorf("port %d sedang dipakai. Periksa apakah Stage Prompt sudah berjalan", port)
	}
	defer ln.Close()
	room, err := openRoom(dir, networks(port))
	if err != nil {
		return err
	}
	link := fmt.Sprintf("http://127.0.0.1:%d/#op=%s", port, room.key)
	fmt.Print("\n  STAGE PROMPT  |  Mode lokal tanpa login\n\n")
	fmt.Println("  Biarkan jendela ini terbuka selama acara.")
	fmt.Println("  Akses operator di laptop ini (rahasia):\n ", link)
	fmt.Println("\n  Layar pembicara room contoh di jaringan lokal:")
	for _, h := range room.hosts {
		fmt.Println(" ", h+"/?view=stage")
	}
	fmt.Println("\n  Klik Output Links di panel operator untuk kode QR.")
	fmt.Println("  Data tersimpan di", room.file)
	fmt.Println("  Tekan Ctrl+C untuk menutup server.")
	if err = startBrowser(link); err != nil {
		fmt.Println("  Buka tautan operator di atas melalui browser.")
	}
	srv := http.Server{Handler: room, ReadTimeout: 8 * time.Second, WriteTimeout: 12 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 16384}
	return srv.Serve(ln)
}
func main() {
	if err := run(); err != nil {
		fmt.Println("Stage Prompt:", err, "\nTekan Enter untuk keluar.")
		fmt.Scanln()
	}
}
