cd /tmp/work/eshm20/repo/oq_computational/oq_configuration_eshm20_v12e_region_main
export OQ_DATADIR=/tmp/work/run/data
for n in $(seq -w 0 31); do n=h$n; [ -s /tmp/work/g005/$n.npz ] && continue
 s=$(date +%s); /tmp/work/oq3.11/bin/oq engine --run job_$n.ini > /tmp/work/g005/$n.log 2>&1
 c=$(grep -o "/tmp/work/run/data/calc_[0-9]*.hdf5" /tmp/work/g005/$n.log | tail -1)
 [ -n "$c" ] && /tmp/work/oq3.11/bin/python /tmp/work/save005.py $c $n >> /tmp/work/g005/done.txt 2>&1 && echo "$n $(( $(date +%s)-s )) s $(date)" >> /tmp/work/g005/done.txt || { echo "$n FAILED $(date)" >> /tmp/work/g005/done.txt; sleep 5; }
done; echo ALL >> /tmp/work/g005/done.txt
